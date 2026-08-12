import axios from "axios";
import { RealmRegistryService } from "./realm-registry.service.js";
// Simple in-memory cache for service account tokens (as per document recommendation)
class ServiceAccountTokenCache {
    constructor() {
        this.cache = new Map();
    }
    get(realmName) {
        const cached = this.cache.get(realmName);
        if (!cached)
            return null;
        // Check if token is expired
        if (Date.now() >= cached.expiresAt) {
            this.cache.delete(realmName);
            return null;
        }
        return cached.token;
    }
    set(realmName, token, expiresAt) {
        this.cache.set(realmName, { token, expiresAt });
    }
    clear() {
        this.cache.clear();
    }
}
const tokenCache = new ServiceAccountTokenCache();
export class ServiceAccountTokenService {
    constructor() {
        this.realmRegistryService = new RealmRegistryService();
    }
    /**
     * Get or refresh service account token for a realm
     */
    async getTokenForRealm(realmName) {
        // Check cache first
        const cachedToken = tokenCache.get(realmName);
        if (cachedToken) {
            return cachedToken;
        }
        try {
            // Find the realm in our registry
            const realm = await this.realmRegistryService.findByRealmName(realmName);
            if (!realm || !realm.enabled) {
                throw new Error(`Realm ${realmName} not found or disabled`);
            }
            // Get decrypted secret
            const secret = await this.realmRegistryService.getDecryptedSecret(realm);
            // Get service account token from OpenRemote
            const tokenUrl = `${process.env.OPENREMOTE_URL}/auth/realms/${realmName}/protocol/openid-connect/token`;
            const params = new URLSearchParams({
                grant_type: "client_credentials",
                client_id: realm.serviceAccountClientId,
                client_secret: secret,
            });
            const response = await axios.post(tokenUrl, params, {
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
            });
            const { access_token, expires_in } = response.data;
            // Calculate expiry time (with 30 seconds buffer to avoid edge cases)
            const expiresAt = Date.now() + (expires_in * 1000) - 30000;
            // Cache the token
            tokenCache.set(realmName, access_token, expiresAt);
            return access_token;
        }
        catch (error) {
            console.error(`Failed to get service account token for realm ${realmName}:`, error);
            // Log loudly as per document recommendation for tenant-wide outages
            console.error(`CRITICAL: Service account failure for realm ${realmName} - affects all users in this realm`);
            throw new Error(`Service account authentication failed for realm ${realmName}`);
        }
    }
    /**
     * Clear token cache (useful for testing or forced refresh)
     */
    clearCache() {
        tokenCache.clear();
    }
}
