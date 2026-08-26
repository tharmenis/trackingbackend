// src/services/vehicle-position-cache.service.ts
//
// Wraps assetService.fetchVehicles with a per-realm TTL result cache and
// in-flight de-duplication, per handoff-specs/vehicle-position-caching.md.
//
// State machine (spec 3.4):
//   Cold      — no entry, or entry TTL expired            → start upstream call (in-flight)
//   In-flight — upstream call pending                     → await existing promise, never start a 2nd call
//   Warm      — resolved result within TTL                → serve from memory
//
// Decisions (spec 7):
//   - Token is fetched OUTSIDE this cache (7.1); failures propagate per-request.
//   - Keyed strictly by realm; the token is NOT part of the key (7.2).
//   - No TTL bypass for user-initiated refresh (7.3).
//   - Any rejected promise is a failure; only resolved promises populate the cache (7.4).
//   - A failed refresh EVICTS a previous warm entry; the error is surfaced (7.5).

import { VehicleAsset } from "../types.js";

/** Fetch a realm's vehicles from upstream. */
export type FetchVehiclesFn = (realm: string, token: string) => Promise<VehicleAsset[]>;

interface WarmEntry {
  value: VehicleAsset[];
  expiresAt: number;
}

interface InFlightEntry {
  promise: Promise<VehicleAsset[]>;
}

type CacheEntry = WarmEntry | InFlightEntry;

const DEFAULT_TTL_MS = 1000;

export function createCachedVehicleFetcher(
  fetchVehicles: FetchVehiclesFn,
  ttlMs: number = Number(process.env.VEHICLE_CACHE_TTL_MS ?? DEFAULT_TTL_MS),
  now: () => number = Date.now,
): (realm: string, token: string) => Promise<VehicleAsset[]> {
  const cache = new Map<string, CacheEntry>();

  return (realm: string, token: string): Promise<VehicleAsset[]> => {
    const entry = cache.get(realm);

    // Warm: serve from memory if within TTL.
    if (entry && "expiresAt" in entry && entry.expiresAt > now()) {
      return Promise.resolve(entry.value);
    }

    // In-flight: join the existing promise (also covers expired-but-in-flight).
    if (entry && "promise" in entry) {
      return entry.promise;
    }

    // Cold (or warm-but-expired): start the upstream call and store as in-flight.
    const promise = fetchVehicles(realm, token)
      .then((vehicles) => {
        cache.set(realm, { value: vehicles, expiresAt: now() + ttlMs });
        return vehicles;
      })
      .catch((err) => {
        // Fail-open: on rejection, evict (in case a stale warm entry lingered) and
        // leave the realm cold. Every waiting caller receives the same rejection.
        cache.delete(realm);
        throw err;
      });

    cache.set(realm, { promise });
    return promise;
  };
}
