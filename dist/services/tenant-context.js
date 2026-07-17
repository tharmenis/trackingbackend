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
        const payload = JSON.parse(payloadJson);
        return payload;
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
