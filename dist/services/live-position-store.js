import { VehicleStatus } from "../types.js";
function createDefaultMeta() {
    return {
        seeded: false,
        feedState: "SEEDING",
        dataAsOf: null,
        lastEventAt: null,
        lastSeedAt: null,
        reconnectCount: 0,
        eventsProcessed: 0,
    };
}
function cloneVehicle(asset) {
    return {
        ...asset,
        location: asset.location ? { ...asset.location } : null,
    };
}
function updateVehicleStatus(asset, timestampMs) {
    return {
        ...asset,
        status: Number.isFinite(timestampMs) ? VehicleStatus.ONLINE : asset.status,
        lastUpdated: Number.isFinite(timestampMs) ? timestampMs : asset.lastUpdated,
    };
}
export class LivePositionStore {
    constructor() {
        this.partitions = new Map();
        this.meta = new Map();
    }
    replaceSnapshot(realmName, assets, receivedAt) {
        const partition = new Map();
        for (const asset of assets) {
            partition.set(asset.id, {
                asset: cloneVehicle(asset),
                receivedAt,
            });
        }
        this.partitions.set(realmName, partition);
        const nextMeta = this.getMeta(realmName);
        nextMeta.seeded = true;
        nextMeta.lastSeedAt = receivedAt;
        nextMeta.dataAsOf = this.computeDataAsOf(partition);
        nextMeta.feedState = nextMeta.feedState === "DEGRADED" ? "DEGRADED" : "LIVE";
        this.meta.set(realmName, nextMeta);
    }
    upsertEvent(realmName, assetId, patch, receivedAt) {
        const partition = this.partitions.get(realmName);
        if (!partition) {
            return false;
        }
        const current = partition.get(assetId);
        if (!current) {
            return false;
        }
        const patchTimestamp = patch.lastUpdated ?? current.asset.lastUpdated;
        if (Number.isFinite(current.asset.lastUpdated) &&
            Number.isFinite(patchTimestamp) &&
            patchTimestamp < current.asset.lastUpdated) {
            return false;
        }
        const updatedAsset = updateVehicleStatus({
            ...cloneVehicle(current.asset),
            location: patch.location ?? current.asset.location,
        }, patchTimestamp);
        partition.set(assetId, {
            asset: updatedAsset,
            receivedAt,
        });
        const nextMeta = this.getMeta(realmName);
        nextMeta.lastEventAt = receivedAt;
        nextMeta.dataAsOf = this.computeDataAsOf(partition);
        nextMeta.eventsProcessed += 1;
        this.meta.set(realmName, nextMeta);
        return true;
    }
    markState(realmName, feedState) {
        const nextMeta = this.getMeta(realmName);
        nextMeta.feedState = feedState;
        this.meta.set(realmName, nextMeta);
    }
    markReconnect(realmName) {
        const nextMeta = this.getMeta(realmName);
        nextMeta.reconnectCount += 1;
        nextMeta.feedState = "DEGRADED";
        this.meta.set(realmName, nextMeta);
    }
    markSeedStarted(realmName) {
        const nextMeta = this.getMeta(realmName);
        nextMeta.feedState = "SEEDING";
        this.meta.set(realmName, nextMeta);
    }
    getAssets(realmName) {
        const partition = this.partitions.get(realmName);
        if (!partition) {
            return [];
        }
        return Array.from(partition.values()).map((entry) => cloneVehicle(entry.asset));
    }
    getSummary(realmName) {
        const partition = this.partitions.get(realmName);
        const meta = this.getMeta(realmName);
        return {
            realmName,
            seeded: meta.seeded,
            feedState: meta.feedState,
            dataAsOf: meta.dataAsOf,
            lastEventAt: meta.lastEventAt,
            lastSeedAt: meta.lastSeedAt,
            reconnectCount: meta.reconnectCount,
            eventsProcessed: meta.eventsProcessed,
            assetCount: partition?.size ?? 0,
        };
    }
    hasSeed(realmName) {
        return this.getMeta(realmName).seeded;
    }
    getMeta(realmName) {
        const existing = this.meta.get(realmName);
        if (existing) {
            return { ...existing };
        }
        return createDefaultMeta();
    }
    computeDataAsOf(partition) {
        let latest = null;
        for (const entry of partition.values()) {
            if (!latest || entry.receivedAt > latest) {
                latest = entry.receivedAt;
            }
        }
        return latest;
    }
}
