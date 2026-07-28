import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { AuthService } from "./services/auth.service.js";
import { AssetService } from "./services/asset.service.js";
import { createVehiclesRouter } from "./routes/vehicles.js";
import { createUsersRouter } from "./routes/users.js";
import { createAlarmsRouter } from "./routes/alarms.js";
import { createAdminRouter } from "./routes/admin.js";
import { PushTokenStore } from "./services/push-token.store.js";
import { AlarmService } from "./services/alarm.service.js";
import { PushService } from "./services/push.service.js";
import { AlarmPollerService } from "./services/alarm-poller.service.js";
import { RealmRegistry } from "./services/realm-registry.js";
import { createAuthRouter } from "./routes/auth.js";
import { prisma } from "./db/prisma.js";
import { LiveMapFeedService } from "./services/live-map-feed.service.js";
dotenv.config();
function validateEnv() {
    const required = ["MASTER_ENCRYPTION_KEY", "ADMIN_REGISTRY_TOKEN"];
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        console.error(`Missing required environment variables: ${missing.join(", ")}`);
        process.exit(1);
    }
}
validateEnv();
const app = express();
const port = Number(process.env.PORT) || 3000;
app.use(cors());
app.use(express.json());
export { app };
async function bootstrap() {
    await prisma.$connect();
    const realmRegistry = new RealmRegistry(prisma);
    await realmRegistry.load();
    if (process.env.OPENREMOTE_REALM && process.env.CLIENT_ID && process.env.CLIENT_SECRET) {
        try {
            const now = new Date().toISOString();
            await realmRegistry.add({
                id: "legacy-1",
                realmName: process.env.OPENREMOTE_REALM,
                orgSlug: process.env.OPENREMOTE_REALM,
                displayName: process.env.OPENREMOTE_REALM,
                serviceAccountClientId: process.env.CLIENT_ID,
                serviceAccountSecretEnc: RealmRegistry.encryptSecret(process.env.CLIENT_SECRET, process.env.MASTER_ENCRYPTION_KEY),
                enabled: true,
                createdAt: now,
                updatedAt: now,
            });
            console.log("Seeded realm registry from legacy env vars (OPENREMOTE_REALM)");
        }
        catch (err) {
            console.error("Failed seeding realm registry:", err);
        }
    }
    const authService = new AuthService();
    const assetService = new AssetService(authService);
    const liveMapFeedService = new LiveMapFeedService(assetService, authService, realmRegistry);
    const pushTokenStore = new PushTokenStore();
    const alarmService = new AlarmService(authService);
    const pushService = new PushService();
    const alarmPollIntervalMs = Number(process.env.ALARM_POLL_INTERVAL_MS) || 30000;
    const alarmPoller = new AlarmPollerService({
        alarmService,
        pushTokenStore,
        pushService,
        intervalMs: alarmPollIntervalMs,
    });
    app.use((req, _res, next) => {
        // console.log("Incoming request", req.method, req.originalUrl);
        next();
    });
    app.use("/api", createVehiclesRouter(liveMapFeedService, realmRegistry));
    app.use(createUsersRouter(pushTokenStore, realmRegistry));
    app.use(createAlarmsRouter(alarmService, realmRegistry));
    app.use("/admin", createAdminRouter(realmRegistry));
    app.use("/auth", createAuthRouter(realmRegistry));
    app.get("/health", (_req, res) => {
        const feeds = liveMapFeedService.getHealthSnapshot();
        res.json({
            status: feeds.some((feed) => feed.feedState === "DEGRADED") ? "degraded" : "ok",
            feeds,
        });
    });
    app.listen(port, () => {
        console.log(`Server running on port ${port}`);
        liveMapFeedService.start();
        console.log(`Alarm poller disabled for now (configured interval would be ${alarmPollIntervalMs}ms)`);
    });
    const shutdown = async () => {
        liveMapFeedService.stop();
        await prisma.$disconnect();
        process.exit(0);
    };
    process.on("SIGINT", () => {
        void shutdown();
    });
    process.on("SIGTERM", () => {
        void shutdown();
    });
}
bootstrap().catch((err) => {
    console.error("Failed to bootstrap server:", err);
    void prisma.$disconnect().finally(() => process.exit(1));
});
