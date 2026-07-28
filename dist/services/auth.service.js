import axios from "axios";
export class AuthService {
    constructor(config) {
        // Cache tokens per realm name
        this.tokenCache = new Map();
        this.defaultOpenRemoteUrl = config?.openRemoteUrl || process.env.OPENREMOTE_URL || "";
        this.defaultRealm = config?.realm || process.env.OPENREMOTE_REALM || "";
        this.defaultClientId = config?.clientId || process.env.CLIENT_ID || "";
        this.defaultClientSecret = config?.clientSecret || process.env.CLIENT_SECRET || "";
    }
    // Backwards-compatible method used by existing code/tests.
    async getToken() {
        return this.getTokenFor({
            openRemoteUrl: this.defaultOpenRemoteUrl,
            realm: this.defaultRealm,
            clientId: this.defaultClientId,
            clientSecret: this.defaultClientSecret,
        });
    }
    // New: obtain a service-account token for a specific realm config.
    async getTokenFor(opts) {
        const key = opts.realm;
        const cached = this.tokenCache.get(key);
        if (!opts.forceRefresh && cached && !this.isExpired(cached)) {
            return cached.accessToken;
        }
        const token = await this.refreshToken(opts);
        return token;
    }
    isExpired(tokenData) {
        // Consider expired 30 seconds before actual expiry to avoid edge cases
        return Date.now() >= tokenData.expiresAt - 30000;
    }
    async refreshToken(opts) {
        const { openRemoteUrl, realm, clientId, clientSecret } = opts;
        const tokenUrl = `${openRemoteUrl}/auth/realms/${realm}/protocol/openid-connect/token`;
        try {
            const params = new URLSearchParams({
                grant_type: "client_credentials",
                client_id: clientId,
                client_secret: clientSecret,
            });
            const response = await axios.post(tokenUrl, params, {
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
            });
            const { access_token, expires_in } = response.data;
            const tokenData = {
                accessToken: access_token,
                expiresAt: Date.now() + expires_in * 1000,
            };
            this.tokenCache.set(realm, tokenData);
            return access_token;
        }
        catch (error) {
            const message = this.buildErrorMessage(error, opts.openRemoteUrl);
            throw new Error(message);
        }
    }
    buildErrorMessage(error, openRemoteUrl) {
        if (axios.isAxiosError(error)) {
            if (error.response) {
                const status = error.response.status;
                const detail = error.response.data?.error_description ||
                    error.response.data?.error ||
                    error.response.statusText;
                return `Authentication failed (HTTP ${status}): ${detail}`;
            }
            if (error.code === "ECONNREFUSED" || error.code === "ENOTFOUND") {
                return `Authentication failed (network error): Unable to reach OpenRemote at ${openRemoteUrl || this.defaultOpenRemoteUrl}`;
            }
            return `Authentication failed (network error): ${error.message}`;
        }
        return `Authentication failed: ${String(error)}`;
    }
}
