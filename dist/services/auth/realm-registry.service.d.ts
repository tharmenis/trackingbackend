export interface Realm {
    id: string;
    realmName: string;
    orgSlug: string;
    displayName: string | null;
    serviceAccountClientId: string;
    serviceAccountSecretEnc: string;
    enabled: boolean;
    createdAt: Date;
    updatedAt: Date;
}
export declare class RealmRegistryService {
    private pool;
    private masterEncryptionKey;
    constructor();
    /**
     * Find a realm by orgSlug
     */
    findByOrgSlug(orgSlug: string): Promise<Realm | null>;
    /**
     * Get all enabled realms
     */
    findAllEnabled(): Promise<Realm[]>;
    /**
     * Get realm by realm name
     */
    findByRealmName(realmName: string): Promise<Realm | null>;
    /**
     * Create or update a realm
     */
    upsertRealm(realmData: {
        realmName: string;
        orgSlug: string;
        displayName?: string;
        serviceAccountClientId: string;
        serviceAccountSecretEnc: string;
        enabled?: boolean;
    }): Promise<Realm>;
    /**
     * Get decrypted service account secret for a realm
     */
    getDecryptedSecret(realm: Realm): Promise<string>;
    /**
     * Close database connection
     */
    close(): Promise<void>;
}
