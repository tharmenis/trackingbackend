import "./env.js";
import express from "express";
import cors from "cors";
import { AssetService } from "./services/asset.service.js";
import { createVehiclesRouter } from "./routes/vehicles.js";
import { createUsersRouter } from "./routes/users.js";
import { createAlarmsRouter } from "./routes/alarms.js";
import { RealmRegistryService } from "./services/auth/realm-registry.service.js";
import { realmResolutionRateLimit } from "./middleware/rate-limit.js";
import { createAdminRealmsRouter } from "./routes/admin-realms.js";
// import { SessionValidationMiddleware } from "./middleware/session-validation.js";
import { ServiceAccountTokenService } from "./services/auth/service-account-token.service.js";
import { createTripHistoryRouter } from "./routes/trip-history.js";
import { TripHistoryService } from "./services/trip-history.service.js";
function validateEnv() {
    const required = [
        "OPENREMOTE_URL",
        "DB_HOST",
        "DB_NAME",
        "DB_USER",
        "DB_PASSWORD",
        "MASTER_ENCRYPTION_KEY",
    ];
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        console.error(`Missing required environment variables: ${missing.join(", ")}`);
        process.exit(1);
    }
}
validateEnv();
// Normalize OPENREMOTE_URL once at startup — fail fast if it's not a valid URL,
// rather than producing broken keycloakBaseUrl/jwksUri values later at request time.
let keycloakBaseUrl;
try {
    const openRemoteUrl = new URL(process.env.OPENREMOTE_URL.trim());
    // Strip any trailing slash so path-joining below is unambiguous.
    keycloakBaseUrl = openRemoteUrl.origin + openRemoteUrl.pathname.replace(/\/+$/, "");
}
catch {
    console.error(`OPENREMOTE_URL is not a valid URL: "${process.env.OPENREMOTE_URL}"`);
    process.exit(1);
}
// Keycloak is reverse-proxied under /auth on this OpenRemote instance.
const KEYCLOAK_PATH_PREFIX = "/auth";
const KEYCLOAK_BASE_URL = `${keycloakBaseUrl}${KEYCLOAK_PATH_PREFIX}`;
function buildJwksUri(realmName) {
    return `${KEYCLOAK_BASE_URL}/realms/${encodeURIComponent(realmName)}/protocol/openid-connect/certs`;
}
const app = express();
const port = Number(process.env.PORT) || 3000;
app.use(cors());
app.use(express.json());
const assetService = new AssetService();
const realmRegistryService = new RealmRegistryService();
const serviceAccountTokenService = new ServiceAccountTokenService();
const tripHistoryService = new TripHistoryService();
// Alarm service disabled for now
// const pushTokenStore = new PushTokenStore();
// const alarmService = new AlarmService(authService);
// const pushService = new PushService();
// const alarmPollIntervalMs = Number(process.env.ALARM_POLL_INTERVAL_MS) || 30_000;
// const alarmPoller = new AlarmPollerService({
//   alarmService,
//   pushTokenStore,
//   pushService,
//   intervalMs: alarmPollIntervalMs,
// });
app.use((req, _res, next) => {
    // console.log("Incoming request", req.method, req.originalUrl, "body:", req.body, "headers:", req.headers);
    next();
});
// Realm resolution endpoint with rate limiting
app.post("/auth/resolve-realm", realmResolutionRateLimit, async (req, res) => {
    try {
        const { orgSlug } = req.body;
        if (!orgSlug || typeof orgSlug !== "string") {
            return res.status(400).json({ error: "orgSlug is required" });
        }
        // Find realm by orgSlug
        const realm = await realmRegistryService.findByOrgSlug(orgSlug);
        if (!realm) {
            return res.status(404).json({ error: "unknown_organization" });
        }
        // Return realm resolution data
        res.json({
            realmName: realm.realmName,
            keycloakBaseUrl: KEYCLOAK_BASE_URL,
            jwksUri: buildJwksUri(realm.realmName),
            clientId: "pcp-tracking-app", // This can be customized per realm in the future
        });
    }
    catch (error) {
        console.error("Error resolving realm:", error);
        res.status(500).json({ error: "Internal server error" });
    }
});
// Mount all routes - authentication will be applied properly in production
app.use("/api", createVehiclesRouter(assetService, serviceAccountTokenService));
app.use("/api", createTripHistoryRouter(tripHistoryService, serviceAccountTokenService));
app.use(createUsersRouter());
app.use(createAlarmsRouter());
app.use(createAdminRealmsRouter());
app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
    // Alarm poller disabled for now
    // console.log(`Alarm poller interval: ${alarmPollIntervalMs}ms`);
    // alarmPoller.start();
});
process.on("SIGINT", async () => {
    // alarmPoller.stop();
    await realmRegistryService.close();
    process.exit(0);
});
process.on("SIGTERM", async () => {
    // alarmPoller.stop();
    await realmRegistryService.close();
    process.exit(0);
});
export { app };
