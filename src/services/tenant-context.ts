export function extractBearerToken(authorizationHeader: string | undefined): string | null {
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

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const segments = token.split(".");
  if (segments.length < 2) {
    return null;
  }

  try {
    const payloadJson = Buffer.from(segments[1], "base64url").toString("utf8");
    const payload = JSON.parse(payloadJson) as Record<string, unknown>;
    return payload;
  } catch {
    return null;
  }
}

export function getRealmNameFromIssuer(issuer: unknown): string | null {
  if (typeof issuer !== "string" || issuer.length === 0) {
    return null;
  }

  const match = issuer.match(/\/realms\/([^/]+)\/?$/);
  if (!match) {
    return null;
  }

  return match[1] || null;
}