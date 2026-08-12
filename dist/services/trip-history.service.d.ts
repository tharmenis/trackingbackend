export interface TripPathPoint {
    lat: number;
    lng: number;
    timestamp: number;
    speedKmh?: number;
}
export interface Trip {
    id: string;
    startTime: number;
    endTime: number;
    path: TripPathPoint[];
    distanceKm: number;
    distanceSource?: string;
    fuelLitres?: number;
    fuelSource?: string;
    avgSpeedKmh?: number;
}
/**
 * Raw shape returned by GET /custom/trips/{imei} — mirrors response-format.json.
 */
interface RawTrip {
    dpTimestamp: number;
    startTime: number;
    endTime: number;
    coordinates: number[][];
    timestamps: number[];
    speeds?: number[];
    distanceKm?: number;
    distanceSource?: string;
    fuelLitres?: number;
    fuelSource?: string;
    licensePlate?: string;
}
export declare class TripHistoryError extends Error {
    status: number;
    constructor(message: string, status: number);
}
/**
 * Normalize a raw upstream trip into the public `Trip` shape, computing
 * `avgSpeedKmh` as distance (km) / moving time (h). The upstream `distanceKm`
 * is trusted when present; otherwise it's derived from consecutive coordinate
 * pairs via haversine.
 */
export declare function normalizeTrip(raw: RawTrip): Trip;
export declare class TripHistoryService {
    private tripsCache;
    private readonly openRemoteUrl;
    constructor(config?: {
        openRemoteUrl: string;
    });
    /** Calls GET /custom/trips/{imei}?from&to&realm on OpenRemote, cached per (realm, imei, range). */
    getTrips(imei: string, realm: string, from: number, to: number, serviceAccountToken: string): Promise<Trip[]>;
}
export {};
