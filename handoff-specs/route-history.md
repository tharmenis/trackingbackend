# Technical Handover — Route History (Backend + Frontend)

| | |
|---|---|
| **Status** | In Development |
| **Prepared for** | Backend Engineer, Mobile Engineer |
| **Feature** | Per-vehicle trip/route history over a selectable time range |
| **Approach** | The custom OpenRemote layer already returns **pre-segmented trips** via `GET /custom/trips/{imei}`. The intermediate service **resolves, proxies, caches, and shapes** — it does not segment, compute distance, or simplify. |

---

## 1. Summary

The deployed custom API (`/api/{realm}/openapi.json`) exposes a `/custom/trips/*` endpoint group that implements fleet trip functionality on top of OpenRemote. Trips arrive already segmented, with distance, fuel, and driving events computed upstream. The intermediate service's job is therefore narrow: translate the public request, call the upstream endpoint, normalize and cache the result, and serve it to the mobile app.

The raw-datapoint path (`POST /asset/datapoint/{assetId}/{attributeName}`) is retained only as a **fallback** for any realm/instance that does not expose the custom layer (section 9).

---

## 2. Upstream endpoint

```
GET /custom/trips/{imei}?from={epochMillis}&to={epochMillis}&realm={realm}
→ 200: TripHistory[]
```

### 2.1 `TripHistory` (one element per trip)

| Field | Type | Notes |
|---|---|---|
| `dpTimestamp` | int64 | Trip identifier / datapoint anchor time. Used as the trip key. |
| `startTime` | int64 | Trip start (epoch ms). |
| `endTime` | int64 | Trip end (epoch ms). |
| `coordinates` | number[][] | Ordered coordinate pairs. **Assume GeoJSON `[lng, lat]` until verified** (section 8). |
| `timestamps` | int64[] | Parallel to `coordinates`; same length, same order. |
| `speeds` | number[] | Per-point speed, parallel to `coordinates`. |
| `distanceKm` | number | Trip distance — **already computed upstream**. |
| `distanceSource` | string | Provenance of the distance figure. Surface it; do not assume. |
| `fuelLitres` | number | Trip fuel — already computed upstream. |
| `fuelSource` | string | Provenance of the fuel figure. |
| `licensePlate` | string | For display. |
| `events` | TripEvent[] | Per-trip driving events (harsh braking/acceleration, etc.). |

### 2.2 `TripEvent`

| Field | Type | Notes |
|---|---|---|
| `parameterId` | int32 | Numeric event code. Decode via the dictionary endpoint (section 3). |
| `modelNumber` | string | Device model; part of the dictionary lookup key. |
| `timestamp` | int64 | Event time (epoch ms). |
| `lat`, `lng` | double | Event location. **Explicit lat/lng here**, unlike the `coordinates` arrays. |
| `value` | double | Event value. |
| `magnitude` | double | Event magnitude/severity. |
| `durationMs` | int64 | Event duration. |

---

## 3. Event decoding (optional, for richer trip cards)

```
GET /custom/vehicle-events/dictionary?model={modelNumber}&lang={lang}
→ 200: { [parameterId]: ParameterInfo }
```

`ParameterInfo`: `{ name, description, group, units }`.

Turns a `TripEvent.parameterId` into a human-readable label/unit. The dictionary is small and stable — **cache it aggressively per `(model, lang)`**. Decode server-side so the mobile app stays dumb and multi-language is centrally controlled.

---

## 4. Public API (intermediate service → mobile)

The external contract is keyed by **`assetId`**, not `imei` — device identifiers must not leak to clients, and the app already speaks in asset IDs.

```
GET /api/routes/{assetId}?from={ISO8601|epochMillis}&to={ISO8601|epochMillis}
→ 200: RouteHistoryResponse
```

`RouteHistoryResponse`:

```
{
  "assetId": string,
  "tripCount": number,
  "trips": [
    {
      "tripId": string,          // from dpTimestamp
      "startTime": string,        // ISO 8601
      "endTime": string,          // ISO 8601
      "points": [                 // normalized to {lat, lng} for the app
        { "lat": number, "lng": number, "timestamp": string, "speed": number }
      ],
      "distanceKm": number,
      "distanceSource": string,
      "fuelLitres": number,
      "fuelSource": string,
      "licensePlate": string,
      "events": [
        { "label": string, "group": string, "units": string,
          "lat": number, "lng": number, "timestamp": string,
          "value": number, "magnitude": number, "durationMs": number }
      ]
    }
  ]
}
```

Shaping responsibilities of the intermediate service, in order:

1. **Resolve** `assetId → imei` (section 5).
2. **Call** `GET /custom/trips/{imei}` with the resolved realm and the range.
3. **Normalize coordinates** from the upstream order to `{lat, lng}` (section 8).
4. **Zip** `coordinates` + `timestamps` + `speeds` into per-point objects.
5. **Convert** epoch-ms fields to ISO 8601.
6. **Decode** events via the dictionary (section 3).
7. **Cache** the shaped result (section 6).

---

## 5. assetId → imei resolution

The upstream trip endpoint is keyed by `imei`; the public API is keyed by `assetId`. Resolution happens **entirely in the backend** — the app never sees or sends an IMEI.

- **Canonical source:** the vehicle asset should carry its IMEI as an attribute. Read it via `GET /asset/{assetId}` (standard OpenRemote API) and extract the IMEI attribute. **Open question:** confirm the exact attribute name holding the IMEI on the vehicle asset type.
- **Cross-check available:** `GET /custom/trips/tracks?realm={realm}&sinceMs={ms}` returns objects containing **both** `assetId` and `imei`, so a realm-wide map can be built/validated from it. `GET /custom/trips/imeis?realm={realm}` lists IMEIs only (no mapping).
- **Recommended:** resolve from the asset attribute on demand and **cache the `assetId → imei` mapping** (effectively static per asset). Refresh lazily on a cache miss or an upstream not-found. Build this resolver as a small standalone component with a clean interface.
- **Failure:** if an `assetId` has no resolvable IMEI, return `404` with a clear body — do not fall through to an empty `200`, which hides misconfiguration.

---

## 6. Caching

Historical trips are immutable, so caching is high-value and safe.

- **Key:** `(realm, imei, from, to)`.
- **Immutable ranges** (`to` strictly in the past): cache indefinitely or with a long TTL.
- **Open-ended ranges** (`to` at/near now, e.g. "today so far"): short TTL (30–60 s). These windows are small and cheap anyway.
- Cache the **shaped** response, not the raw upstream payload, so cache hits skip normalization and event decoding too.
- In-memory to start; Redis only if you already run it or need cross-replica sharing.
- Normalize quick-range windows to stable `(from, to)` pairs so users in a realm/timezone share cache entries.

---

## 7. Guardrails and multi-tenant scoping

- **Range cap:** reject ranges beyond a configured maximum (`ROUTE_MAX_RANGE_DAYS`) with a `400` before calling upstream, so a large request cannot stall the upstream hop.
- **Upstream timeout:** align with the existing OpenRemote client timeout; return `503` on upstream timeout, not `500`.
- **Realm scoping (critical):** the `realm` passed to `/custom/trips/{imei}` **must be the realm resolved from the validated JWT**, never a client-supplied value. Because `realm` is an explicit query parameter on the custom endpoints, this endpoint is a direct cross-tenant data-leak surface — a request authenticated against realm A must never read realm B's trips.
- **Error semantics:** `401` → re-login; `503` → upstream unavailable / retry; `404` → unknown asset or no IMEI mapping. Keep these distinct so the app can react correctly (a realm-wide service-account failure surfaces here as `503`, and must not read as a broken session).

---

## 8. Coordinate order — verify before shipping

`coordinates` is `[number, number]` (or arrays thereof). OpenRemote stores `location` as a GeoJSON point, which is `[lng, lat]`. **Verify against live data** (pick a known vehicle and confirm the first value is longitude). Getting this backwards silently places vehicles in the wrong location. The intermediate service normalizes to `{lat, lng}` for the mobile Maps SDKs; `TripEvent` already exposes explicit `lat`/`lng` and needs no reordering.

---

## 9. Fallback for realms without the custom layer

If any tenant realm/instance does **not** expose `/custom/trips/*`, fall back to raw datapoints for that realm only:

```
POST /asset/datapoint/{assetId}/{attributeName}   (attributeName = "location")
body: AssetDatapointQuery   → ValueDatapointObject[]
```

…and segment in-service (time-gap split, stationary-point collapse, RDP simplification, distance via haversine). Detect capability per realm (feature flag in the Realm Registry, or a probe of the custom endpoint) rather than per request. **Confirm whether every target realm runs the custom layer** — if they all do, this section can be dropped entirely.

---

## 10. Frontend (mobile)

- **Rendering:** one `Polyline` per trip, indexed colors, start/end markers, `LatLngBounds` camera fit (all trips on load; selected trip on tap). Points arrive pre-simplified from upstream — the client stays dumb.
- **Rich trip cards:** the response carries `distanceKm`, `fuelLitres`, `licensePlate`, and decoded `events` per trip. Trip rows can show distance, fuel, and an event count/badges without extra calls; event pins can be dropped on the polyline at their `lat`/`lng`.
- **Data flow:** fetch on range change with **request cancellation** (a later selection must win over an in-flight earlier one); map skeleton while loading; explicit empty state when `tripCount === 0`.
- **Errors:** map `401 → re-login`, `503 → "service unavailable, retry"`, `404 → "no data for this vehicle"`. Do not render a `503` as an empty map.
- **Ranges:** quick ranges (Today / Yesterday / Last 7 / Last 30) plus a custom picker. Keep windows normalized to help backend cache hits.

---

## 11. Acceptance criteria

- `GET /api/routes/{assetId}` returns pre-segmented trips sourced from `/custom/trips/{imei}`, with no in-service segmentation on custom-enabled realms.
- `assetId → imei` resolution is correct and cached, and happens entirely server-side; an asset with no IMEI returns `404`, not empty `200`.
- Coordinates render in the correct real-world location (order verified).
- A request authenticated against realm A never returns realm B trips, even if a different `realm` is supplied by the client.
- Repeated identical past-range queries hit cache and do not call upstream.
- Trip cards display distance, fuel, license plate, and decoded events.
- On a realm without the custom layer, the datapoint fallback produces equivalent (if slightly less rich) trips.

---

## 12. Open questions

- Exact vehicle-asset **attribute name** that holds the IMEI.
- **Coordinate order** of `coordinates` (confirm `[lng, lat]`).
- **Auth mechanism** on `/custom/*`: the spec omits the `Authorization` header these endpoints usually list and takes `realm` as a query param (siblings like `arrived`/`fired` use `sig`/`exp` signed-URL params). Confirm the trip endpoints accept the realm service-account bearer token the same way the standard REST API does.
- Whether **all** target realms expose the custom layer (determines whether section 9 is needed).
- Semantics of `distanceSource` / `fuelSource` values, for correct labelling in the UI.
- Timezone handling for quick ranges (server vs. device timezone) so "Yesterday" is unambiguous.