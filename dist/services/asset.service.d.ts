import { VehicleAsset } from "../types.js";
export interface OpenRemoteAsset {
    id: string;
    name: string;
    type: string;
    realm: string;
    imei: string | null;
    attributes: Record<string, {
        value: unknown;
        timestamp: number;
        type: string;
    }>;
}
/**
 * Parse a single OpenRemote asset JSON object into our VehicleAsset model.
 */
export declare function parseAsset(asset: OpenRemoteAsset, now?: number): VehicleAsset;
/**
 * Service that queries OpenRemote
 * for vehicle assets via the backend proxy pattern.
 */
export declare class AssetService {
    private readonly openRemoteUrl;
    constructor(config?: {
        openRemoteUrl: string;
    });
    fetchVehicles(realm: string, token?: string): Promise<VehicleAsset[]>;
}
