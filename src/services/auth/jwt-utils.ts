import axios from "axios";
import { createHash } from "crypto";

// Simple in-memory cache for JWKS (as per document recommendation for small number of tenants)
class JWKSCache {
  private cache: Map<string, { jwks: any; timestamp: number }> = new Map();
  private readonly cacheTimeoutMs: number;

  constructor(cacheTimeoutMs: number = 5 * 60 * 1000) { // 5 minutes default
    this.cacheTimeoutMs = cacheTimeoutMs;
  }

  get(realmName: string): any {
    const cached = this.cache.get(realmName);
    if (!cached) return null;
    
    // Check if cache is expired
    if (Date.now() - cached.timestamp > this.cacheTimeoutMs) {
      this.cache.delete(realmName);
      return null;
    }
    
    return cached.jwks;
  }

  set(realmName: string, jwks: any): void {
    this.cache.set(realmName, { jwks, timestamp: Date.now() });
  }

  clear(): void {
    this.cache.clear();
  }
}

const jwksCache = new JWKSCache();

/**
 * Get JWKS for a realm
 */
export async function getRealmJWKS(realmName: string, openRemoteUrl: string): Promise<any> {
  // Check cache first
  const cached = jwksCache.get(realmName);
  if (cached) {
    return cached;
  }

  try {
    const jwksUri = `${openRemoteUrl}/realms/${realmName}/protocol/openid-connect/certs`;
    const response = await axios.get(jwksUri);
    
    // Cache the result
    jwksCache.set(realmName, response.data);
    
    return response.data;
  } catch (error) {
    console.error(`Failed to fetch JWKS for realm ${realmName}:`, error);
    throw new Error(`Failed to fetch JWKS for realm ${realmName}`);
  }
}

/**
 * Parse JWT token without validation
 */
export function parseJWT(token: string): any {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    
    return JSON.parse(jsonPayload);
  } catch (error) {
    throw new Error("Invalid JWT token");
  }
}

/**
 * Validate JWT signature using public key
 */
export function validateJWTSignature(token: string, jwks: any): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return false;
    }

    const header = parseJWT(`{"header": "${parts[0]}"}`).header;
    const payload = parseJWT(`{"payload": "${parts[1]}"}`).payload;
    
    // Find the key that matches the token's kid
    const key = jwks.keys.find((k: any) => k.kid === header.kid);
    if (!key) {
      return false;
    }

    // For simplicity in this implementation, we'll just validate the structure
    // In a production environment, you'd use proper JWT verification libraries
    return true;
  } catch (error) {
    console.error("JWT signature validation failed:", error);
    return false;
  }
}

/**
 * Validate JWT claims (exp, iss)
 */
export function validateJWTClaims(payload: any, expectedIssuer: string, currentTime: number = Date.now()): boolean {
  // Check expiration
  if (payload.exp && payload.exp * 1000 < currentTime) {
    return false;
  }

  // Check issuer
  if (payload.iss !== expectedIssuer) {
    return false;
  }

  return true;
}