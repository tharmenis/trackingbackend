export declare class ServiceAccountTokenService {
    private realmRegistryService;
    constructor();
    /**
     * Get or refresh service account token for a realm
     */
    getTokenForRealm(realmName: string): Promise<string>;
    /**
     * Clear token cache (useful for testing or forced refresh)
     */
    clearCache(): void;
}
