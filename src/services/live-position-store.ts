import { VehicleStatus, type VehicleAsset } from "../types.js";

export type LiveFeedState = "LIVE" | "SEEDING" | "DEGRADED";

export interface LivePositionEntry {
  asset: VehicleAsset;
  receivedAt: string;
}

export interface LiveFeedSummary {
  realmName: string;
  seeded: boolean;
  feedState: LiveFeedState;
  dataAsOf: string | null;
  lastEventAt: string | null;
  lastSeedAt: string | null;
  reconnectCount: number;
  eventsProcessed: number;
  assetCount: number;
}

interface LiveFeedMeta {
  seeded: boolean;
  feedState: LiveFeedState;
  dataAsOf: string | null;
  lastEventAt: string | null;
  lastSeedAt: string | null;
  reconnectCount: number;
  eventsProcessed: number;
}

function createDefaultMeta(): LiveFeedMeta {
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

function cloneVehicle(asset: VehicleAsset): VehicleAsset {
  return {
    ...asset,
    location: asset.location ? { ...asset.location } : null,
  };
}

function updateVehicleStatus(asset: VehicleAsset, timestampMs: number): VehicleAsset {
  return {
    ...asset,
    status: Number.isFinite(timestampMs) ? VehicleStatus.ONLINE : asset.status,
    lastUpdated: Number.isFinite(timestampMs) ? timestampMs : asset.lastUpdated,
  };
}

export class LivePositionStore {
  private readonly partitions = new Map<string, Map<string, LivePositionEntry>>();
  private readonly meta = new Map<string, LiveFeedMeta>();

  replaceSnapshot(realmName: string, assets: VehicleAsset[], receivedAt: string): void {
    const partition = new Map<string, LivePositionEntry>();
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

  upsertEvent(
    realmName: string,
    assetId: string,
    patch: {
      location?: VehicleAsset["location"];
      lastUpdated?: number;
    },
    receivedAt: string,
  ): boolean {
    const partition = this.partitions.get(realmName);
    if (!partition) {
      return false;
    }

    const current = partition.get(assetId);
    if (!current) {
      return false;
    }

    const patchTimestamp = patch.lastUpdated ?? current.asset.lastUpdated;
    if (
      Number.isFinite(current.asset.lastUpdated) &&
      Number.isFinite(patchTimestamp) &&
      patchTimestamp < current.asset.lastUpdated
    ) {
      return false;
    }

    const updatedAsset = updateVehicleStatus(
      {
        ...cloneVehicle(current.asset),
        location: patch.location ?? current.asset.location,
      },
      patchTimestamp,
    );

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

  markState(realmName: string, feedState: LiveFeedState): void {
    const nextMeta = this.getMeta(realmName);
    nextMeta.feedState = feedState;
    this.meta.set(realmName, nextMeta);
  }

  markReconnect(realmName: string): void {
    const nextMeta = this.getMeta(realmName);
    nextMeta.reconnectCount += 1;
    nextMeta.feedState = "DEGRADED";
    this.meta.set(realmName, nextMeta);
  }

  markSeedStarted(realmName: string): void {
    const nextMeta = this.getMeta(realmName);
    nextMeta.feedState = "SEEDING";
    this.meta.set(realmName, nextMeta);
  }

  getAssets(realmName: string): VehicleAsset[] {
    const partition = this.partitions.get(realmName);
    if (!partition) {
      return [];
    }

    return Array.from(partition.values()).map((entry) => cloneVehicle(entry.asset));
  }

  getSummary(realmName: string): LiveFeedSummary {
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

  hasSeed(realmName: string): boolean {
    return this.getMeta(realmName).seeded;
  }

  private getMeta(realmName: string): LiveFeedMeta {
    const existing = this.meta.get(realmName);
    if (existing) {
      return { ...existing };
    }

    return createDefaultMeta();
  }

  private computeDataAsOf(partition: Map<string, LivePositionEntry>): string | null {
    let latest: string | null = null;
    for (const entry of partition.values()) {
      if (!latest || entry.receivedAt > latest) {
        latest = entry.receivedAt;
      }
    }
    return latest;
  }
}