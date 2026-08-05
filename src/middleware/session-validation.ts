import { Request, Response, NextFunction } from "express";
import { RealmRegistryService } from "../services/auth/realm-registry.service.js";
import { 
  parseJWT, 
  validateJWTSignature, 
  validateJWTClaims,
  getRealmJWKS 
} from "../services/auth/jwt-utils.js";

export class SessionValidationMiddleware {
  private realmRegistryService: RealmRegistryService;
  
  constructor() {
    this.realmRegistryService = new RealmRegistryService();
  }

  /**
   * Middleware to validate authenticated requests
   */
  async validate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // Extract token from Authorization header
      const authHeader = req.header("Authorization");
      
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Missing or invalid authorization token" });
      }
      
      const token = authHeader.substring(7); // Remove "Bearer " prefix
      
      // Parse the JWT token
      let payload;
      try {
        payload = parseJWT(token);
      } catch (error) {
        return res.status(401).json({ error: "Invalid token format" });
      }
      
      // Get the issuer (realm) from the token
      const issuer = payload.iss;
      if (!issuer) {
        return res.status(401).json({ error: "Token missing issuer" });
      }
      
      // Extract realm name from issuer URL (assuming format like: https://your-openremote-host/auth/realms/my-realm)
      let realmName;
      try {
        const url = new URL(issuer);
        const pathParts = url.pathname.split('/');
        realmName = pathParts[pathParts.length - 1];
      } catch (error) {
        return res.status(401).json({ error: "Invalid issuer URL in token" });
      }
      
      // Find the realm in our registry
      const realm = await this.realmRegistryService.findByRealmName(realmName);
      
      if (!realm || !realm.enabled) {
        return res.status(401).json({ error: "Unauthorized - invalid or disabled realm" });
      }
      
      // Get JWKS for this realm
      const jwks = await getRealmJWKS(realmName, process.env.OPENREMOTE_URL || "");
      
      // Validate signature
      if (!validateJWTSignature(token, jwks)) {
        return res.status(401).json({ error: "Invalid token signature" });
      }
      
      // Validate claims (exp, iss)
      const currentTime = Date.now();
      if (!validateJWTClaims(payload, issuer, currentTime)) {
        return res.status(401).json({ error: "Token validation failed" });
      }
      
      // If we get here, the token is valid
      // Store realm info in request for later use
      (req as any).realm = realm;
      (req as any).tokenPayload = payload;
      
      next();
    } catch (error) {
      console.error("Session validation error:", error);
      res.status(500).json({ error: "Internal server error during session validation" });
    }
  }
}