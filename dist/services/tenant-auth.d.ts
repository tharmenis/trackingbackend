import { RealmRegistry, type RealmRecord } from "./realm-registry.js";
type JwtPayload = Record<string, unknown>;
export interface TenantContext {
    realm: RealmRecord;
    tokenPayload: JwtPayload;
}
export declare function extractBearerToken(authorizationHeader: string | undefined): string | null;
export declare function decodeJwtPayload(token: string): JwtPayload | null;
export declare function getRealmNameFromIssuer(issuer: unknown): string | null;
export declare function resolveTenantContextFromRequest(authorizationHeader: string | undefined, registry: RealmRegistry): Promise<TenantContext>;
export declare function getUserIdentityFromTokenPayload(payload: JwtPayload): string;
export declare class TenantAuthError extends Error {
    readonly statusCode: number;
    readonly errorCode: string;
    constructor(statusCode: number, errorCode: string);
}
export {};
