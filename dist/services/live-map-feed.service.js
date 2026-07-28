import WebSocket from "ws";
import { RealmRegistry } from "./realm-registry.js";
import { LivePositionStore } from "./live-position-store.js";
export class LiveMapFeedService {
    constructor(assetService, authService, registry, store = new LivePositionStore(), options = {}) {
        this.controllers = new Map();
        this.unsubscribeRegistry = null;
        this.syncPromise = null;
        this.assetService = assetService;
        this.authService = authService;
        this.registry = registry;
        this.store = store;
        this.openRemoteUrl = options.openRemoteUrl || process.env.OPENREMOTE_URL || "";
        this.pingIntervalMs = options.pingIntervalMs || Number(process.env.WS_PING_INTERVAL_MS) || 30000;
        this.reconnectBaseMs = options.reconnectBaseMs || Number(process.env.WS_RECONNECT_BASE_MS) || 1000;
        this.reconnectMaxMs = options.reconnectMaxMs || Number(process.env.WS_RECONNECT_MAX_MS) || 60000;
        this.webSocketFactory = options.webSocketFactory || ((url) => new WebSocket(url));
        this.random = options.random || Math.random;
        this.now = options.now || (() => Date.now());
    }
    start() {
        if (this.unsubscribeRegistry) {
            return;
        }
        this.unsubscribeRegistry = this.registry.subscribe(() => {
            void this.syncWithRegistry();
        });
        void this.syncWithRegistry();
    }
    stop() {
        if (this.unsubscribeRegistry) {
            this.unsubscribeRegistry();
            this.unsubscribeRegistry = null;
        }
        for (const controller of this.controllers.values()) {
            this.stopController(controller);
        }
        this.controllers.clear();
    }
    async syncWithRegistry() {
        if (this.syncPromise) {
            return this.syncPromise;
        }
        this.syncPromise = this.doSyncWithRegistry().finally(() => {
            this.syncPromise = null;
        });
        return this.syncPromise;
    }
    getAssetsForRealm(realmName) {
        return this.store.getAssets(realmName);
    }
    getRealmSummary(realmName) {
        return this.store.getSummary(realmName);
    }
    getHealthSnapshot() {
        return this.registry.list().map((realm) => this.store.getSummary(realm.realmName));
    }
    hasSeed(realmName) {
        return this.store.hasSeed(realmName);
    }
    async doSyncWithRegistry() {
        const activeRealms = this.registry.list().filter((realm) => realm.enabled);
        const activeRealmNames = new Set(activeRealms.map((realm) => realm.realmName));
        for (const realm of activeRealms) {
            const existing = this.controllers.get(realm.realmName);
            if (!existing) {
                const controller = this.createController(realm);
                this.controllers.set(realm.realmName, controller);
                void this.startController(controller);
                continue;
            }
            if (existing.realm.updatedAt !== realm.updatedAt || existing.realm.serviceAccountClientId !== realm.serviceAccountClientId) {
                existing.realm = realm;
                this.restartController(existing);
            }
        }
        for (const [realmName, controller] of this.controllers.entries()) {
            if (!activeRealmNames.has(realmName)) {
                this.stopController(controller);
                this.controllers.delete(realmName);
            }
        }
    }
    createController(realm) {
        return {
            realm,
            socket: null,
            stopped: false,
            subscribing: false,
            seedCompleted: false,
            eventBuffer: [],
            reconnectTimer: null,
            pingTimer: null,
            pongTimer: null,
        };
    }
    restartController(controller) {
        this.stopController(controller);
        controller.stopped = false;
        controller.seedCompleted = false;
        controller.eventBuffer = [];
        void this.startController(controller);
    }
    async startController(controller) {
        controller.stopped = false;
        controller.seedCompleted = false;
        this.store.markSeedStarted(controller.realm.realmName);
        try {
            await this.seedSnapshot(controller);
            if (controller.stopped) {
                return;
            }
            await this.connectSocket(controller, "initial");
        }
        catch (error) {
            this.handleControllerFailure(controller, error);
        }
    }
    async connectSocket(controller, mode) {
        const token = await this.authService.getTokenFor({
            openRemoteUrl: this.openRemoteUrl,
            realm: controller.realm.realmName,
            clientId: controller.realm.serviceAccountClientId,
            clientSecret: this.decryptSecret(controller.realm),
            forceRefresh: true,
        });
        const socket = this.webSocketFactory(this.buildWebSocketUrl(controller.realm.realmName, token));
        controller.socket = socket;
        socket.on("open", () => {
            if (controller.stopped) {
                return;
            }
            controller.subscribing = true;
            socket.send(this.buildSubscribeMessage(controller.realm.realmName));
            this.startPingLoop(controller);
            if (mode === "reconnect") {
                void this.seedSnapshot(controller);
            }
        });
        socket.on("message", (data) => {
            const text = this.coerceMessage(data);
            if (text.length === 0) {
                return;
            }
            void this.handleSocketMessage(controller, text);
        });
        socket.on("pong", () => {
            if (controller.pongTimer) {
                clearTimeout(controller.pongTimer);
                controller.pongTimer = null;
            }
        });
        socket.on("error", () => {
            // Close handler drives the reconnect.
        });
        socket.on("close", () => {
            this.stopPingLoop(controller);
            controller.socket = null;
            controller.subscribing = false;
            if (!controller.stopped) {
                this.scheduleReconnect(controller);
            }
        });
    }
    async handleSocketMessage(controller, rawMessage) {
        if (rawMessage.startsWith("SUBSCRIBED:")) {
            controller.subscribing = false;
            if (controller.seedCompleted) {
                this.store.markState(controller.realm.realmName, "LIVE");
            }
            this.flushBufferedEvents(controller);
            return;
        }
        if (rawMessage.startsWith("UNAUTHORIZED:")) {
            this.store.markState(controller.realm.realmName, "DEGRADED");
            this.closeSocket(controller);
            return;
        }
        if (!rawMessage.startsWith("TRIGGERED:")) {
            return;
        }
        const updates = this.parseTriggeredMessage(rawMessage, controller.realm.realmName);
        if (updates.length === 0) {
            return;
        }
        if (!controller.seedCompleted) {
            controller.eventBuffer.push(...updates);
            return;
        }
        for (const update of updates) {
            this.applyUpdate(controller.realm.realmName, update);
        }
    }
    parseTriggeredMessage(rawMessage, realmName) {
        const payloadText = rawMessage.slice("TRIGGERED:".length);
        try {
            const payload = JSON.parse(payloadText);
            const events = Array.isArray(payload.events) ? payload.events : Array.isArray(payload.data) ? payload.data : [payload];
            const updates = [];
            for (const event of events) {
                if (!event || typeof event !== "object") {
                    continue;
                }
                const candidate = event;
                const assetId = this.findAssetId(candidate);
                if (!assetId) {
                    continue;
                }
                const attributeName = this.extractString(candidate.attributeName) ?? this.extractString(candidate.attribute) ?? this.extractString(candidate.name);
                if (attributeName && attributeName !== "location") {
                    continue;
                }
                const location = this.findLocation(candidate);
                if (!location) {
                    continue;
                }
                const timestampMs = this.findTimestampMs(candidate);
                updates.push({
                    assetId,
                    location,
                    timestampMs,
                    receivedAt: new Date(this.now()).toISOString(),
                });
            }
            return updates;
        }
        catch (error) {
            console.warn(`Failed to parse TRIGGERED payload for ${realmName}:`, String(error));
            return [];
        }
    }
    applyUpdate(realmName, update) {
        const applied = this.store.upsertEvent(realmName, update.assetId, {
            location: update.location,
            lastUpdated: update.timestampMs,
        }, update.receivedAt);
        if (applied) {
            this.store.markState(realmName, "LIVE");
        }
    }
    flushBufferedEvents(controller) {
        if (controller.eventBuffer.length === 0) {
            return;
        }
        const buffered = controller.eventBuffer.splice(0, controller.eventBuffer.length);
        for (const update of buffered) {
            this.applyUpdate(controller.realm.realmName, update);
        }
    }
    async seedSnapshot(controller) {
        this.store.markSeedStarted(controller.realm.realmName);
        const assets = await this.assetService.fetchVehiclesForRealm(controller.realm);
        const receivedAt = new Date(this.now()).toISOString();
        this.store.replaceSnapshot(controller.realm.realmName, assets, receivedAt);
        controller.seedCompleted = true;
        this.flushBufferedEvents(controller);
        if (controller.subscribing) {
            this.store.markState(controller.realm.realmName, "LIVE");
        }
    }
    scheduleReconnect(controller) {
        this.store.markReconnect(controller.realm.realmName);
        if (controller.reconnectTimer) {
            clearTimeout(controller.reconnectTimer);
        }
        const attempt = this.store.getSummary(controller.realm.realmName).reconnectCount;
        const cappedDelay = Math.min(this.reconnectMaxMs, this.reconnectBaseMs * 2 ** Math.max(0, attempt - 1));
        const delay = Math.floor(this.random() * cappedDelay);
        controller.reconnectTimer = setTimeout(() => {
            controller.reconnectTimer = null;
            if (!controller.stopped) {
                void this.reconnectController(controller);
            }
        }, delay);
    }
    async reconnectController(controller) {
        controller.seedCompleted = false;
        controller.eventBuffer = [];
        this.store.markSeedStarted(controller.realm.realmName);
        try {
            await this.connectSocket(controller, "reconnect");
        }
        catch (error) {
            this.handleControllerFailure(controller, error);
        }
    }
    handleControllerFailure(controller, error) {
        controller.seedCompleted = false;
        this.store.markState(controller.realm.realmName, "DEGRADED");
        console.error(`Live feed for realm ${controller.realm.realmName} failed`, error);
        this.closeSocket(controller);
        if (!controller.stopped) {
            this.scheduleReconnect(controller);
        }
    }
    startPingLoop(controller) {
        this.stopPingLoop(controller);
        controller.pingTimer = setInterval(() => {
            if (!controller.socket || controller.stopped) {
                return;
            }
            if (typeof controller.socket.ping === "function") {
                controller.socket.ping();
            }
            if (controller.pongTimer) {
                clearTimeout(controller.pongTimer);
            }
            controller.pongTimer = setTimeout(() => {
                this.closeSocket(controller);
                if (!controller.stopped) {
                    this.scheduleReconnect(controller);
                }
            }, this.pingIntervalMs * 2);
        }, this.pingIntervalMs);
    }
    stopPingLoop(controller) {
        if (controller.pingTimer) {
            clearInterval(controller.pingTimer);
            controller.pingTimer = null;
        }
        if (controller.pongTimer) {
            clearTimeout(controller.pongTimer);
            controller.pongTimer = null;
        }
    }
    stopController(controller) {
        controller.stopped = true;
        if (controller.reconnectTimer) {
            clearTimeout(controller.reconnectTimer);
            controller.reconnectTimer = null;
        }
        this.stopPingLoop(controller);
        this.closeSocket(controller);
    }
    closeSocket(controller) {
        if (controller.socket) {
            try {
                controller.socket.close();
            }
            catch {
                // Ignore close failures.
            }
        }
        controller.socket = null;
        controller.subscribing = false;
    }
    decryptSecret(realm) {
        const masterKey = process.env.MASTER_ENCRYPTION_KEY;
        if (!masterKey) {
            throw new Error("MASTER_ENCRYPTION_KEY is required to decrypt service account credentials");
        }
        return RealmRegistry.decryptSecret(realm.serviceAccountSecretEnc, masterKey);
    }
    buildWebSocketUrl(realmName, token) {
        const url = new URL("/websocket/events", this.openRemoteUrl);
        url.searchParams.set("Realm", realmName);
        url.searchParams.set("Authorization", `Bearer ${token}`);
        return url.toString();
    }
    buildSubscribeMessage(realmName) {
        return `SUBSCRIBE:${JSON.stringify({
            eventType: "attribute",
            filter: { filterType: "asset", attributeNames: ["location"] },
            subscriptionId: `live-map-${realmName}`,
        })}`;
    }
    coerceMessage(data) {
        if (typeof data === "string") {
            return data;
        }
        if (Buffer.isBuffer(data)) {
            return data.toString("utf8");
        }
        if (ArrayBuffer.isView(data)) {
            return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString("utf8");
        }
        if (data instanceof ArrayBuffer) {
            return Buffer.from(data).toString("utf8");
        }
        return "";
    }
    extractString(value) {
        return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
    }
    findAssetId(value, depth = 0) {
        if (!value || typeof value !== "object" || depth > 5) {
            return null;
        }
        const candidate = value;
        const direct = this.extractString(candidate.assetId) ?? this.extractString(candidate.id) ?? this.extractString(candidate.entityId) ?? this.extractString(candidate.resourceId);
        if (direct) {
            return direct;
        }
        for (const nestedValue of Object.values(candidate)) {
            const nested = this.findAssetId(nestedValue, depth + 1);
            if (nested) {
                return nested;
            }
        }
        return null;
    }
    findLocation(value, depth = 0) {
        if (!value || typeof value !== "object" || depth > 5) {
            return null;
        }
        const candidate = value;
        const direct = this.extractLocation(candidate.location ?? candidate.value ?? candidate.newValue ?? candidate.oldValue ?? candidate.payload);
        if (direct) {
            return direct;
        }
        for (const nestedValue of Object.values(candidate)) {
            const nested = this.findLocation(nestedValue, depth + 1);
            if (nested) {
                return nested;
            }
        }
        return null;
    }
    findTimestampMs(value, depth = 0) {
        if (depth > 5) {
            return this.now();
        }
        const direct = this.extractTimestampMs(value);
        if (direct !== this.now()) {
            return direct;
        }
        if (!value || typeof value !== "object") {
            return this.now();
        }
        const candidate = value;
        const timestampKeys = ["timestamp", "time", "occurredAt", "eventTime", "lastUpdated", "updatedAt"];
        for (const key of timestampKeys) {
            const nested = this.extractTimestampMs(candidate[key]);
            if (nested !== this.now()) {
                return nested;
            }
        }
        for (const nestedValue of Object.values(candidate)) {
            const nested = this.findTimestampMs(nestedValue, depth + 1);
            if (nested !== this.now()) {
                return nested;
            }
        }
        return this.now();
    }
    extractLocation(value) {
        if (!value || typeof value !== "object") {
            return null;
        }
        const candidate = value;
        const type = this.extractString(candidate.type);
        const coordinates = candidate.coordinates;
        if (type === "Point" && Array.isArray(coordinates) && coordinates.length >= 2) {
            const [lng, lat] = coordinates;
            if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
                return { lat, lng };
            }
        }
        const lat = candidate.lat;
        const lng = candidate.lng ?? candidate.lon ?? candidate.longitude;
        if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
            return { lat, lng };
        }
        return null;
    }
    extractTimestampMs(value) {
        if (typeof value === "number" && Number.isFinite(value)) {
            return value;
        }
        if (typeof value === "string" && value.trim().length > 0) {
            const parsed = Date.parse(value);
            return Number.isFinite(parsed) ? parsed : this.now();
        }
        return this.now();
    }
}
