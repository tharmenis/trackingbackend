import crypto from "crypto";
const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;
const jwksCache = new Map();
export function extractBearerToken(authorizationHeader) {
    if (!authorizationHeader) {
        return null;
    }
    const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
        return null;
    }
    const token = match[1].trim();
    return token.length > 0 ? token : null;
}
export function decodeJwtPayload(token) {
    const segments = token.split(".");
    if (segments.length < 2) {
        return null;
    }
    try {
        const payloadJson = Buffer.from(segments[1], "base64url").toString("utf8");
        return JSON.parse(payloadJson);
    }
    catch {
        return null;
    }
}
export function getRealmNameFromIssuer(issuer) {
    if (typeof issuer !== "string" || issuer.length === 0) {
        return null;
    }
    const match = issuer.match(/\/realms\/([^/]+)\/?$/);
    if (!match) {
        return null;
    }
    return match[1] || null;
}
export async function resolveTenantContextFromRequest(authorizationHeader, registry) {
    const token = extractBearerToken(authorizationHeader);
    if (!token) {
        throw new TenantAuthError(401, "missing_bearer_token");
    }
    const payload = decodeJwtPayload(token);
    if (!payload) {
        throw new TenantAuthError(401, "invalid_access_token");
    }
    const issuer = payload.iss;
    if (typeof issuer !== "string" || issuer.length === 0) {
        throw new TenantAuthError(401, "missing_token_issuer");
    }
    const realmName = getRealmNameFromIssuer(issuer);
    if (!realmName) {
        throw new TenantAuthError(401, "invalid_token_issuer");
    }
    const realm = registry.findByRealmName(realmName);
    if (!realm) {
        throw new TenantAuthError(403, "unknown_or_disabled_realm");
    }
    const keycloakBaseUrl = getKeycloakBaseUrlFromIssuer(issuer);
    if (!keycloakBaseUrl) {
        throw new TenantAuthError(401, "invalid_token_issuer");
    }
    await verifyJwtSignature(token, payload, keycloakBaseUrl, realmName);
    return { realm, tokenPayload: payload };
}
export function getUserIdentityFromTokenPayload(payload) {
    const preferredUsername = payload.preferred_username;
    if (typeof preferredUsername === "string" && preferredUsername.trim().length > 0) {
        return preferredUsername.trim();
    }
    const subject = payload.sub;
    if (typeof subject === "string" && subject.trim().length > 0) {
        return subject.trim();
    }
    return "unknown";
}
export class TenantAuthError extends Error {
    constructor(statusCode, errorCode) {
        super(errorCode);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
    }
}
function getKeycloakBaseUrlFromIssuer(issuer) {
    const trimmed = issuer.replace(/\/$/, "");
    const index = trimmed.indexOf("/realms/");
    if (index < 0) {
        return null;
    }
    return `${trimmed.slice(0, index)}/auth`;
}
async function verifyJwtSignature(token, payload, keycloakBaseUrl, realmName) {
    const header = decodeJwtHeader(token);
    if (!header || typeof header.alg !== "string" || header.alg !== "RS256") {
        throw new TenantAuthError(401, "unsupported_token_algorithm");
    }
    const kid = typeof header.kid === "string" ? header.kid : null;
    if (!kid) {
        throw new TenantAuthError(401, "missing_token_key_id");
    }
    const issuer = payload.iss;
    if (typeof issuer !== "string" || issuer.length === 0) {
        throw new TenantAuthError(401, "missing_token_issuer");
    }
    const expectedIssuer = `${keycloakBaseUrl}/realms/${realmName}`;
    if (issuer.replace(/\/$/, "") !== expectedIssuer.replace(/\/$/, "")) {
        throw new TenantAuthError(401, "token_issuer_mismatch");
    }
    const exp = payload.exp;
    if (typeof exp !== "number" || Date.now() >= exp * 1000) {
        throw new TenantAuthError(401, "token_expired");
    }
    const jwk = await getMatchingJwk(keycloakBaseUrl, realmName, kid);
    if (!jwk) {
        throw new TenantAuthError(401, "unknown_token_key");
    }
    const verified = await crypto.webcrypto.subtle.verify("RSASSA-PKCS1-v1_5", jwk, base64UrlToBytes(token.split(".").slice(0, 2).join(".")), base64UrlToBytes(token.split(".")[2] ?? ""));
    if (!verified) {
        throw new TenantAuthError(401, "invalid_token_signature");
    }
}
function decodeJwtHeader(token) {
    const headerSegment = token.split(".")[0];
    if (!headerSegment) {
        return null;
    }
    try {
        const headerJson = Buffer.from(headerSegment, "base64url").toString("utf8");
        return JSON.parse(headerJson);
    }
    catch {
        return null;
    }
}
async function getMatchingJwk(keycloakBaseUrl, realmName, kid) {
    const cacheKey = `${keycloakBaseUrl}::${realmName}`;
    const cached = jwksCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() && cached.keysByKid.has(kid)) {
        return cached.keysByKid.get(kid) ?? null;
    }
    const jwks = await fetchJwks(keycloakBaseUrl, realmName);
    const keysByKid = new Map();
    for (const entry of jwks) {
        keysByKid.set(entry.kid, entry.key);
    }
    jwksCache.set(cacheKey, {
        expiresAt: Date.now() + JWKS_CACHE_TTL_MS,
        keysByKid,
    });
    return keysByKid.get(kid) ?? null;
}
async function fetchJwks(keycloakBaseUrl, realmName) {
    const url = `${keycloakBaseUrl}/realms/${realmName}/protocol/openid-connect/certs`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new TenantAuthError(502, "failed_to_fetch_jwks");
    }
    const data = (await response.json());
    const keys = data.keys ?? [];
    const result = [];
    for (const jwk of keys) {
        if (!jwk.kid || jwk.kty !== "RSA" || jwk.use !== "sig") {
            continue;
        }
        const key = await crypto.webcrypto.subtle.importKey("jwk", jwk, {
            name: "RSASSA-PKCS1-v1_5",
            hash: "SHA-256",
        }, false, ["verify"]);
        result.push({ key, kid: jwk.kid });
    }
    return result;
}
function base64UrlToBytes(value) {
    return Buffer.from(value, "base64url");
}
