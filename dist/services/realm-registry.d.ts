export interface RealmRecord {
    id: string;
    realmName: string;
    orgSlug: string;
    displayName?: string;
    publicClientId?: string;
    serviceAccountClientId: string;
    serviceAccountSecretEnc: Buffer;
    enabled: boolean;
    createdAt: string;
    updatedAt: string;
}
/**
 * Simple in-memory realm registry for the prototype.
 * In future this should be backed by a real database table.
 */
export declare class RealmRegistry {
    private realms;
    constructor(initial?: RealmRecord[]);
    list(): RealmRecord[];
    findByOrgSlug(orgSlug: string): RealmRecord | undefined;
    findByRealmName(realmName: string): RealmRecord | undefined;
    add(record: RealmRecord): void;
    static encryptSecret(plain: string, masterKey: string): Buffer;
    static decryptSecret(enc: Buffer, masterKey: string): string;
}
export default RealmRegistry;
