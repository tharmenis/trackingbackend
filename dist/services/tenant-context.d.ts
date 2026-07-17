export declare function extractBearerToken(authorizationHeader: string | undefined): string | null;
export declare function decodeJwtPayload(token: string): Record<string, unknown> | null;
export declare function getRealmNameFromIssuer(issuer: unknown): string | null;
