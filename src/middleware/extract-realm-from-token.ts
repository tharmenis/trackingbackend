import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import jwksClient from "jwks-rsa";

declare global {
  namespace Express {
    interface Request {
      realm?: string;
    }
  }
}

const KEYCLOAK_BASE_URL = process.env.KEYCLOAK_BASE_URL; // e.g. "https://auth.example.com"
if (!KEYCLOAK_BASE_URL) {
  throw new Error("KEYCLOAK_BASE_URL environment variable is required");
}

// Cache one JWKS client per realm so we're not re-creating them per request
const jwksClients = new Map<string, jwksClient.JwksClient>();
function getJwksClientForRealm(realm: string) {
  if (!jwksClients.has(realm)) {
    jwksClients.set(
      realm,
      jwksClient({
        jwksUri: `${KEYCLOAK_BASE_URL}/realms/${realm}/protocol/openid-connect/certs`,
        cache: true,
        rateLimit: true,
      })
    );
  }
  return jwksClients.get(realm)!;
}

export const validateTokenAndExtractRealm = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing or invalid authorization header" });
    }

    const token = authHeader.substring(7);

    // Step 1: decode WITHOUT verifying, just to find the issuer/realm
    const unverified = jwt.decode(token, { complete: true });
    if (!unverified || typeof unverified.payload === "string") {
      return res.status(401).json({ error: "Invalid token structure" });
    }

    const issuer = unverified.payload.iss;
    if (typeof issuer !== "string" || !issuer.startsWith(KEYCLOAK_BASE_URL)) {
      return res.status(401).json({ error: "Untrusted token issuer" });
    }

    const realmMatch = issuer.match(/\/realms\/([a-zA-Z0-9_-]+)$/);
    if (!realmMatch) {
      return res.status(401).json({ error: "Invalid token issuer" });
    }
    const claimedRealm = realmMatch[1];

    // Step 2: verify signature against that realm's JWKS
    const client = getJwksClientForRealm(claimedRealm);
    const signingKey = await new Promise<string>((resolve, reject) => {
      client.getSigningKey(unverified.header.kid, (err, key) => {
        if (err || !key) return reject(err ?? new Error("No signing key found"));
        resolve(key.getPublicKey());
      });
    });

    const decodedToken = jwt.verify(token, signingKey, {
      algorithms: ["RS256"],
      issuer, // pin expected issuer during verification too
    });

    if (typeof decodedToken !== "object" || typeof decodedToken.iss !== "string") {
      return res.status(401).json({ error: "Invalid token structure" });
    }

    // Now trusted: re-derive realm from the *verified* payload
    const verifiedRealmMatch = decodedToken.iss.match(/\/realms\/([a-zA-Z0-9_-]+)$/);
    if (!verifiedRealmMatch) {
      return res.status(401).json({ error: "Invalid token issuer" });
    }

    req.realm = verifiedRealmMatch[1];
    return next();
  } catch (error) {
    if (!(error instanceof jwt.TokenExpiredError || error instanceof jwt.JsonWebTokenError)) {
      console.error("Unexpected token validation error:", error);
    }
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};