# Technical Handover — Trip History API (Frontend Integration)

| | |
|---|---|
| **Status** | In Development |
| **Prepared for** | Mobile Engineer |
| **Feature** | Per-vehicle trip/route history over a selectable time range |
| **Backend endpoint** | `GET /api/trip-history/:imei?dates=<range>` |
| **Auth** | Bearer JWT (Keycloak) |

---

## 1. Summary

The backend exposes trip history for a single vehicle. It proxies the request to an OpenRemote custom layer, **normalizes** the raw trip data into a clean, frontend-ready shape (coordinates converted to `{lat, lng}`, per-point `timestamp`/`speedKmh` zipped in), and **enriches** each trip with `avgSpeedKmh`, `distanceKm`, and `fuelLitres`. The mobile app stays "dumb": it renders what it gets, no client-side distance/speed math.

The endpoint is keyed by **IMEI**, not asset ID. The app already surfaces the IMEI as part of the `Vehicle` object it picks, so it passes it straight through.

---

## 2. Endpoint

```
GET /api/trip-history/:imei?dates=<preset-or-custom-range>
```

| Part | Required | Notes |
|---|---|---|
| `imei` (path) | Yes | The vehicle's IMEI, e.g. `356938035643809` |
| `dates` (query) | Yes | A preset slot or a custom range (see section 3) |

### Example

```http
GET /api/trip-history/356938035643809?dates=24h
Authorization: Bearer <access_token>
```

---

## 3. The `dates` parameter

Two accepted shapes:

### 3.1 Preset slot

`<amount><unit>` where unit is `h` (hours) or `d` (days). The range is `now - amount .. now`.

| Value | Meaning |
|---|---|
| `6h` | Last 6 hours |
| `12h` | Last 12 hours |
| `1d` | Last 24 hours |
| `7d` | Last 7 days |

### 3.2 Custom range

```
Aug 1, 2026, 9:00 AM - Aug 7, 2026, 6:00 PM
```

This matches the output of JavaScript's `toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })`. **Must be URL-encoded** in the query string. In practice, the backend parses the string — the app should send either a preset slot or a custom range formatted exactly as above.

> ⚠️ **Cap:** ranges wider than the configured maximum (default **7 days**, `ROUTE_HISTORY_MAX_RANGE_DAYS`) are rejected with `400`. Keep the custom picker bounded to ~7 days for now.

---

## 4. Authentication

- Send `Authorization: Bearer <access_token>` on every request.
- The token is the user's Keycloak access token (obtained from the existing login flow — same token used for `POST /api/vehicles`).
- The backend derives the tenant realm from the **verified token's issuer** and resolves the correct service-account credentials for that realm. The client must **never** send a realm parameter on this endpoint — doing so is ignored in production and is a data-leak risk.
- `401` responses mean the token is missing/expired/invalid → the app should re-login.

---

## 5. Response schema

**200 OK** — an array of trips, most recent first (upstream ordering):

```json
[
  {
    "id": "1786017718635",
    "startTime": 1786017088798,
    "endTime": 1786017718635,
    "path": [
      {
        "lat": 39.676265,
        "lng": 19.766061,
        "timestamp": 1786017088798,
        "speedKmh": 71
      }
    ],
    "distanceKm": 8.393,
    "distanceSource": "tripOdo",
    "fuelLitres": 0.6,
    "fuelSource": "fuelCan",
    "avgSpeedKmh": 48
  }
]
```

### Field reference

| Field | Type | Always present? | Notes |
|---|---|---|---|
| `id` | string | Yes | Trip identifier (upstream `dpTimestamp` as string). Use as list key. |
| `startTime` | number (epoch ms) | Yes | Trip start. |
| `endTime` | number (epoch ms) | Yes | Trip end. |
| `path` | array | Yes | Ordered track points. **`[lng, lat]` is already swapped to `{lat, lng}` — no reordering needed.** |
| `path[].lat` | number | Yes | Latitude. |
| `path[].lng` | number | Yes | Longitude. |
| `path[].timestamp` | number (epoch ms) | Yes | Point time. |
| `path[].speedKmh` | number | Optional | Instantaneous speed at that point (may be missing on the last point). |
| `distanceKm` | number | Yes | Trip distance in km. From upstream odometer when available; haversine fallback otherwise. |
| `distanceSource` | string | Optional | Provenance of the distance figure (e.g. `tripOdo`). Surface as-is, don't assume units. |
| `fuelLitres` | number | Optional | Trip fuel consumption in litres. |
| `fuelSource` | string | Optional | Provenance of the fuel figure (e.g. `fuelCan`). |
| `avgSpeedKmh` | number | Yes | **Average speed in km/h, computed server-side** = `distanceKm / moving time` (stationary gaps where both consecutive speeds are 0 are excluded). `0` when there is no moving time. |

---

## 6. Error mapping

| Status | Body | Meaning | App behavior |
|---|---|---|---|
| `200` | `Trip[]` | Success | Render trips. |
| `400` | `{ "error": "<message>" }` | Missing/invalid `dates`, `imei`, or range exceeds max (7 days) | Show a validation message; adjust the range picker. |
| `401` | `{ "error": "..." }` | Missing/expired/invalid token; realm not found in token | Re-login. Do **not** show as empty map. |
| `404` | `{ "error": "..." }` | No trips found for this IMEI in the range | Show "no data for this vehicle" empty state. |
| `502` | `{ "error": "..." }` | Upstream service-account failure | Treat as service unavailable / retry. |
| `503` | `{ "error": "..." }` | Upstream timeout / trip-history service unavailable | Treat as service unavailable / retry. Do **not** render as empty map. |

---

## 7. Mobile rendering guidance

- **One `Polyline` per trip**, indexed colors; start/end markers per trip.
- **Camera fit:** `LatLngBounds` over all trips on load; over the selected trip on tap.
- **Trip cards** can show `distanceKm`, `fuelLitres`, and `avgSpeedKmh` directly — no extra calls.
- **Points arrive pre-simplified** from upstream — render as-is.
- **Empty state:** `200` with `[]` (or a trip array of length 0) → "No trips in this period".
- **Request cancellation:** on range change, cancel the in-flight request — the latest selection must win.
- **Loading:** skeleton while fetching; explicit empty state when done and no trips.

---

## 8. Example client calls

### Fetch last 24 hours

```ts
const res = await fetch(
  `https://api.example.com/api/trip-history/${imei}?dates=24h`,
  {
    headers: { Authorization: `Bearer ${accessToken}` },
  }
);
```

### Fetch a custom range

```ts
const from = new Date(2026, 7, 1, 9, 0).toLocaleString("en-US", {
  month: "short", day: "numeric", year: "numeric",
  hour: "numeric", minute: "2-digit",
});
const to = new Date(2026, 7, 7, 18, 0).toLocaleString("en-US", {
  month: "short", day: "numeric", year: "numeric",
  hour: "numeric", minute: "2-digit",
});
const dates = encodeURIComponent(`${from} - ${to}`);
const res = await fetch(
  `https://api.example.com/api/trip-history/${imei}?dates=${dates}`,
  { headers: { Authorization: `Bearer ${accessToken}` } }
);
```

---

## 9. Open questions / notes for the frontend team

- **Coordinate order** in `path` is normalized to `{lat, lng}` server-side (upstream is GeoJSON `[lng, lat]`). If any point ever looks mirrored on the map, tell the backend — the swap is a single line in `normalizeTrip`.
- `distanceKm`/`avgSpeedKmh` are derived from the upstream odometer reading. If a realm's odometer is unreliable, the backend falls back to haversine — worth a visual sanity check against known routes.
- `avgSpeedKmh` excludes idle time (stationary gaps). If the product wants "door-to-door" average (idle included) instead, that's a small backend change — flag it early.
