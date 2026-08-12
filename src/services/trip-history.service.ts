// src/services/trip-history.service.ts
//
// Mirrors the shape of asset.service.ts / service-account-token.service.ts:
// plain axios calls against OpenRemote, realm-scoped, with a small in-memory cache.
//
// No assetId -> imei lookup here: the frontend already holds the imei (it's
// surfaced as part of the Vehicle it picked), so it's passed straight through.

import axios from "axios";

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

export class TripHistoryError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "TripHistoryError";
    this.status = status;
  }
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Normalize a raw upstream trip into the public `Trip` shape, computing
 * `avgSpeedKmh` as distance (km) / moving time (h). The upstream `distanceKm`
 * is trusted when present; otherwise it's derived from consecutive coordinate
 * pairs via haversine.
 */
export function normalizeTrip(raw: RawTrip): Trip {
  const coordinates = raw.coordinates ?? [];
  const timestamps = raw.timestamps ?? [];

  const path: TripPathPoint[] = coordinates.map((coord, i) => {
    const [lng, lat] = coord;
    return {
      lat,
      lng,
      timestamp: timestamps[i] ?? 0,
      speedKmh: raw.speeds?.[i],
    };
  });

  // distanceKm: prefer upstream, fall back to haversine over the path.
  let distanceKm = raw.distanceKm ?? 0;
  if (!raw.distanceKm) {
    distanceKm = path.reduce((acc, point, i) => {
      if (i === 0) return 0;
      const prev = path[i - 1];
      return acc + haversineKm(prev.lat, prev.lng, point.lat, point.lng);
    }, 0);
  }

  // Moving time = time between first and last point, excluding gaps where the
  // vehicle was stationary (speed 0). If no speeds, fall back to startTime/endTime.
  let movingTimeMs = 0;
  if (raw.speeds && raw.speeds.length > 0) {
    for (let i = 1; i < timestamps.length; i++) {
      const prevSpeed = raw.speeds[i - 1];
      const curSpeed = raw.speeds[i];
      if (prevSpeed > 0 || curSpeed > 0) {
        movingTimeMs += timestamps[i] - timestamps[i - 1];
      }
    }
  } else {
    movingTimeMs = raw.endTime - raw.startTime;
  }

  const movingTimeH = movingTimeMs / 3_600_000;
  const avgSpeedKmh =
    movingTimeH > 0 ? Math.round((distanceKm / movingTimeH) * 10) / 10 : 0;

  return {
    id: String(raw.dpTimestamp),
    startTime: raw.startTime,
    endTime: raw.endTime,
    path,
    distanceKm,
    distanceSource: raw.distanceSource,
    fuelLitres: raw.fuelLitres,
    fuelSource: raw.fuelSource,
    avgSpeedKmh,
  };
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const TRIPS_CACHE_TTL_MS = 60 * 1000; // just enough to dedupe rapid repeat requests (e.g. re-renders)

/** Set TRIP_HISTORY_DEBUG=1 (or "true") to enable verbose per-request logging. */
const DEBUG = ["1", "true"].includes((process.env.DEBUG || "").toLowerCase());

function debugLog(...args: unknown[]): void {
  if (DEBUG) console.log("[trip-history]", ...args);
}

function redact(token: string | undefined): string {
  if (!token) return "<none>";
  return token.length > 12 ? `${token.slice(0, 6)}…${token.slice(-4)}` : "<redacted>";
}

export class TripHistoryService {
  private tripsCache = new Map<string, CacheEntry<Trip[]>>();

  private readonly openRemoteUrl: string;

  constructor(config?: { openRemoteUrl: string }) {
    this.openRemoteUrl = config?.openRemoteUrl || process.env.OPENREMOTE_URL || "";
  }

  /** Calls GET /custom/trips/{imei}?from&to&realm on OpenRemote, cached per (realm, imei, range). */
  async getTrips(
    imei: string,
    realm: string,
    from: number,
    to: number,
    serviceAccountToken: string
  ): Promise<Trip[]> {
    const cacheKey = `${realm}:${imei}:${from}:${to}`;
    const cached = this.tripsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      debugLog(`cache HIT`, { cacheKey, remainingMs: cached.expiresAt - Date.now() });
      return cached.value;
    }
    debugLog(`cache MISS`, { cacheKey, cacheSize: this.tripsCache.size });

    const url = `${this.openRemoteUrl}/api/${realm}/custom/trips/${imei}`;

    let response;
    try {
      debugLog(`GET ${url}`, {
        params: { from, to, realm },
        authorization: `Bearer ${redact(serviceAccountToken)}`,
      });

      response = await axios.get(url, {
        params: { from, to, realm },
        headers: { Authorization: `Bearer ${serviceAccountToken}` },
        timeout: 15_000,
      });

      debugLog(`OpenRemote responded ${response.status}`, {
        bytes: response.data ? JSON.stringify(response.data).length : 0,
        bodyShape: Array.isArray(response.data)
          ? `array[${response.data.length}]`
          : typeof response.data === "object" && response.data !== null
            ? `object{${Object.keys(response.data).join(",")}}`
            : typeof response.data,
      });
    } catch (err: any) {
      // Log the upstream failure with enough context to debug without the stack only.
      console.error(
        `[trip-history] Upstream request failed for imei ${imei} (realm ${realm}, ${from}-${to}):`,
        err?.response
          ? {
              status: err.response.status,
              statusText: err.response.statusText,
              data: err.response.data,
            }
          : { message: err?.message, code: err?.code },
      );

      if (err.response?.status === 404) {
        throw new TripHistoryError(`No trips found for imei ${imei}`, 404);
      }
      throw new TripHistoryError(`Failed to fetch trips for imei ${imei}`, 502);
    }

    // NOTE: adjust this once the real /custom/trips response shape is confirmed —
    // currently assumes either a bare array or a { trips: [...] } wrapper.
    const rawTrips: RawTrip[] = Array.isArray(response.data)
      ? response.data
      : response.data?.trips ?? [];

    if (rawTrips.length === 0) {
      console.warn(
        `[trip-history] Upstream returned no trips for imei ${imei} (realm ${realm}, ${from}-${to})`,
      );
    }

    const trips: Trip[] = rawTrips.map(normalizeTrip);

    this.tripsCache.set(cacheKey, { value: trips, expiresAt: Date.now() + TRIPS_CACHE_TTL_MS });
    return trips;
  }
}