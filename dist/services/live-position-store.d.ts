import { type VehicleAsset } from "../types.js";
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
export declare class LivePositionStore {
    private readonly partitions;
    private readonly meta;
    replaceSnapshot(realmName: string, assets: VehicleAsset[], receivedAt: string): void;
    upsertEvent(realmName: string, assetId: string, patch: {
        location?: VehicleAsset["location"];
        lastUpdated?: number;
    }, receivedAt: string): boolean;
    markState(realmName: string, feedState: LiveFeedState): void;
    markReconnect(realmName: string): void;
    markSeedStarted(realmName: string): void;
    getAssets(realmName: string): VehicleAsset[];
    getSummary(realmName: string): LiveFeedSummary;
    hasSeed(realmName: string): boolean;
    private getMeta;
    private computeDataAsOf;
}
