import { VehicleAsset } from "../types.js";
/** Fetch a realm's vehicles from upstream. */
export type FetchVehiclesFn = (realm: string, token: string) => Promise<VehicleAsset[]>;
export declare function createCachedVehicleFetcher(fetchVehicles: FetchVehiclesFn, ttlMs?: number, now?: () => number): (realm: string, token: string) => Promise<VehicleAsset[]>;
