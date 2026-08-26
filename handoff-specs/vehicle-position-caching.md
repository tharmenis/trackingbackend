# Spec — Realm-Scoped Vehicle Position Cache

| | |
|---|---|
| **Status** | Implemented |
| **Area** | `POST /api/vehicles` |
| **Motivation** | Avoid a transport rewrite (MQTT / WebSocket) by removing redundant upstream calls |
| **Change footprint** | One new file (`vehicle-position-cache.service.ts`) + one wrapper construction line + one call-site swap in `routes/vehicles.ts` |

---

## 1. Problem

`POST /api/vehicles` calls `assetService.fetchVehicles(realm, token)` fresh on every request. Nothing in the current path caches the actual position data between requests, so if multiple sessions in the same realm are polling the Live Map screen concurrently, each poll from each session triggers its own upstream call to OpenRemote — even when they land within milliseconds of each other and would return identical data.

This is the actual source of load, not the choice of transport. Switching to MQTT or WebSocket would incidentally fix it (by moving from N pollers to 1 backend subscriber), but at the cost of a new auth model (handshake-time JWT validation instead of per-request), new connection lifecycle management, and mobile-side reconnect/heartbeat logic — a much larger change than the problem requires.

## 2. Goal

Collapse concurrent polls for the same realm into a single upstream OpenRemote call, without changing:
- The HTTP polling model the mobile app already uses
- Auth (`validateTokenAndExtractRealm` stays exactly as-is)
- Error semantics (`401`/`502` responses unchanged)
- Anything on the mobile side

## 3. Design

A new module, `vehicle-position-cache.service.ts`, wraps `assetService.fetchVehicles` with two behaviors, keyed per realm:

### 3.1 Result cache (TTL-based)

Each realm's last successful result is stored in memory with an expiry timestamp. A poll landing within the TTL window is served from memory — no upstream call.

### 3.2 In-flight de-duplication

If the cache is cold or expired and multiple requests for the same realm arrive before the first upstream call resolves, they all await the *same* in-flight promise rather than each triggering their own call. This is the part that matters most under concurrent load — without it, a TTL cache alone still lets a burst of simultaneous polls each fire before any of them populate the cache.

### 3.3 Fail-open on error

If the upstream call rejects, the shared promise rejects for every waiting caller and nothing is cached. A transient OpenRemote failure is never masked as stale/empty "cached" data — the existing `502` handling in the route is unaffected.

### 3.4 Cache state machine

Per realm, the cache is in exactly one of three states:

| State | Meaning | On incoming request |
|---|---|---|
| **Cold** | No entry, or the entry's TTL has expired. | Start an upstream call and store its promise as in-flight. |
| **In-flight** | An upstream call is pending. | **Await the existing in-flight promise** — never start a second parallel call. |
| **Warm** | A resolved result exists and is within TTL. | Serve from memory; no upstream call. |

Key transitions:

- **Cold → In-flight:** first request (or first after TTL expiry) starts the upstream call.
- **In-flight → Warm:** the promise resolves; the result is cached with a fresh TTL, and every waiting caller receives it.
- **In-flight → Cold:** the promise rejects; the in-flight entry is cleared, every waiting caller receives the error, and nothing is cached (3.3, 7.5).
- **Warm → Cold:** TTL expires. The entry is no longer servable; the next request treats it as cold and may join an in-flight call.
- **Expired-but-in-flight:** a request arriving after TTL expiry **while another poll is still in flight** joins that in-flight promise (the expired entry is simply no longer warm). It does **not** start a second upstream call.

This is the behavior implementers must match — the expired-but-in-flight case is the one most likely to be mis-implemented as a second parallel call, which would defeat the cache's purpose.

## 4. Configuration

| Variable | Default | Notes |
|---|---|---|
| `VEHICLE_CACHE_TTL_MS` | `1000` | Vehicle position cache TTL. Set in `.env` (currently `1000` = 1s). The mobile app polls every **1.5s**; a TTL longer than the poll interval adds perceived staleness without reducing request volume. Revisit once the poll interval is confirmed. |

## 5. Scope / isolation

The cache is keyed strictly by `realm`, matching the existing multi-tenant isolation model — one realm's cache traffic and content never touches another realm's entry. No cross-tenant data can end up in the same cache bucket.

## 6. Non-goals / explicitly out of scope

- **Not a push/streaming solution.** Clients still poll; this only reduces redundant upstream work per poll cycle. Latency is still bounded by the poll interval.
- **Not distributed.** The cache is an in-memory `Map` local to one backend process, consistent with the existing `service-account-token.service.ts` caching pattern. If the backend ever scales to multiple instances behind a load balancer, this cache would need to move to a shared store (e.g. Redis) to stay effective — not needed at current scale.

## 7. Decisions (resolved)

The following design decisions are locked. Implement against these; revisit only if the constraints change.

### 7.1 Token fetch: outside the cache

The service-account token is fetched **outside** the cache, per-request, exactly as `routes/vehicles.ts` does today:

```ts
const serviceAccountToken = await serviceAccountTokenService.getTokenForRealm(req.realm);
const vehicles = await cachedFetchVehicles(req.realm, serviceAccountToken);
```

The cache wraps **only** `fetchVehicles(realm, token)`. Rationale: the token service already caches per realm (in-memory), so deduping the token fetch inside the cache buys ~nothing, while coupling the cache to `ServiceAccountTokenService` would blur its responsibility and complicate unit tests. A token failure is therefore **neither deduped nor cached** — it propagates per-request as today.

### 7.2 Cache key: realm-only (token excluded)

The key is `realm`, and the token is intentionally **not** part of it. Safe because the token is a *credential*, not a *data selector*: the upstream URL is `POST /api/{realm}/asset/query`, and any valid service-account token for a realm authorizes access to that same realm's data. Token refresh/rotation produces a new token for the same realm, but the data returned is identical — serving a later request from an earlier call's cached result is correct.

**Invariant this relies on:** every valid token for a realm has identical data scope. This holds today (per-realm service account, full realm visibility). If OpenRemote ever gives distinct service accounts within one realm different asset visibility, the token (or its identity) must join the key.

### 7.3 User-initiated refresh: no TTL bypass

All requests — including pull-to-refresh / screen re-entry — go through the same cache. No `?fresh=` flag, no cache-skip header. Simplicity over freshness; the TTL is short.

### 7.4 Failure definition for fail-open

A failure is **any rejected promise** (network error, HTTP error status, timeout). Only a **resolved** promise populates the cache. Token-fetch rejections are out of scope here — they occur outside the cache (7.1) and propagate per-request.

### 7.5 Failed refresh vs. previous good entry

- **Cold cache, first poll fails:** nothing cached; every caller receives the error. Unambiguous.
- **Warm cache, refresh fails:** the **previous good entry is evicted** and the error is surfaced to the caller. We do **not** keep serving stale last-known positions. This is consistent with section 3.3's fail-open principle — a transient upstream failure is never masked as stale data.

## 8. Integration point

```ts
// routes/vehicles.ts
const cachedFetchVehicles = createCachedVehicleFetcher(
  assetService.fetchVehicles.bind(assetService)
);

router.post("/vehicles", validateTokenAndExtractRealm, async (req, res) => {
  if (!req.realm) return res.status(401).json({ error: "Realm not found in token" });
  const serviceAccountToken = await serviceAccountTokenService.getTokenForRealm(req.realm);
  const vehicles = await cachedFetchVehicles(req.realm, serviceAccountToken);
  res.json(vehicles);
});
```

No changes to the factory-function router pattern, middleware order, or error responses.

**Wrapper construction:** the cached fetcher is constructed **once**, at module scope of `routes/vehicles.ts` (or passed into `createVehiclesRouter` alongside `assetService`), never inside the router factory per request. The factory is currently called once at startup, but constructing the wrapper at module scope guarantees a single cache instance even if the factory is ever invoked more than once (e.g. in tests).

## 9. When to revisit (i.e. when this stops being enough)

- Concurrent viewers per realm regularly climb into the dozens or more, such that even collapsed upstream calls start to add measurable load.
- Product wants sub-second position latency — polling (cached or not) has an inherent lag floor equal to the poll interval.
- Push infrastructure is being built for another reason anyway (e.g. re-enabling the disabled alarm/push pipeline) — at that point the marginal cost of reusing that plumbing for positions too is low, and MQTT/WebSocket becomes worth revisiting on its own merits rather than as a fix for this specific problem.

## 10. Testing notes

- Unit test: N concurrent calls for the same realm within the TTL window should result in exactly 1 call to the underlying `fetchVehicles`.
- Unit test: a call after TTL expiry should trigger a fresh upstream call.
- Unit test: an upstream rejection should propagate to all waiting callers and leave the cache unpopulated for that realm.
- Unit test: two different realms polled concurrently should never share a cache entry or an in-flight promise.
- Unit test: a request arriving after TTL expiry while another poll is still in flight should **join the in-flight promise** and not start a second upstream call (3.4).
- Unit test: a failed refresh should **evict** a previous warm entry — the next request after the failure must go upstream, not serve the stale result (7.5).
- Unit test: a token-fetch rejection (`serviceAccountTokenService.getTokenForRealm` rejects) propagates per-request and is **not** deduped or cached (7.1).