export declare class AuthService {
    private tokenCache;
    private readonly defaultOpenRemoteUrl;
    private readonly defaultRealm;
    private readonly defaultClientId;
    private readonly defaultClientSecret;
    constructor(config?: {
        openRemoteUrl: string;
        realm: string;
        clientId: string;
        clientSecret: string;
    });
    getToken(): Promise<string>;
    getTokenFor(opts: {
        openRemoteUrl: string;
        realm: string;
        clientId: string;
        clientSecret: string;
        forceRefresh?: boolean;
    }): Promise<string>;
    private isExpired;
    private refreshToken;
    private buildErrorMessage;
}
