# Technical Handover — Live Map: Switch from Polling Proxy to OpenRemote WebSocket Subscription

| | |
|---|---|
| **Status** | In Development |
| **Prepared for** | Backend Engineer |
| **Feature** | Real-time asset position feed for the live map, sourced from per-realm OpenRemote event subscriptions |
| **Depends on** | OpenRemote Manager events WebSocket; Realm Registry; per-realm Keycloak service accounts (client_credentials) |
| **Client impact** | None — the mobile app contract is unchanged in this phase |

---

## 1. Purpose

Today, every live-map refresh from a mobile client results in the backend intermediate service forwarding a request to OpenRemote. With N connected clients polling on an interval, OpenRemote receives continuous load that scales linearly with active users, per realm.

This handover replaces that pattern: the backend opens **one persistent WebSocket per realm** to the OpenRemote Manager events endpoint, subscribes to location attribute events, and maintains an **in-memory last-known-position store**. The existing live-map endpoint continues to exist unchanged, but is now answered from memory instead of being proxied upstream.

OpenRemote upstream load for the live map becomes **O(realms)** instead of **O(clients × poll rate)**.

---

## 2. Scope

### 2.1 In scope

- Per-realm WebSocket connection manager (connect, authenticate, subscribe, reconnect).
- In-memory last-known-position store, strictly partitioned by realm.
- Snapshot seeding of the store via the existing OpenRemote REST API on startup and on every reconnect.
- Serving the existing live-map endpoint from the in-memory store, with the current response contract preserved.
- Observability: connection state metrics, alerting on realm-wide subscription failure.

### 2.2 Out of scope

- Pushing updates to mobile clients (WebSocket/SSE from this service to the app). The app continues to poll this service. This is a possible later phase and **must not be assumed** by this implementation.
- Persisting position or route data to any database. The store is ephemeral by design; OpenRemote remains the single source of truth.
- Route History (`GET /api/routes/{assetId}`) — unaffected; it continues to query OpenRemote datapoints on demand per its own handover.

---

## 3. Target Architecture

- For each active realm in the Realm Registry, the service holds exactly one WebSocket connection to that realm's OpenRemote Manager.
- Each connection subscribes to AttributeEvents and filters for the `location` attribute of the realm's assets.
- Events update an in-memory map: `realm → { assetId → { lat, lng, timestamp, receivedAt } }`. Each event overwrites the previous entry for its asset; no history is retained.
- The live-map endpoint validates the caller's JWT as today, resolves the realm, and reads **only that realm's partition** of the store.
- On process start and on every reconnect, the store partition for the affected realm is reseeded with a single REST snapshot query of current asset locations before events are applied on top.

---

## 4. OpenRemote Events WebSocket Protocol

### 4.1 Endpoint and authentication

```
wss://{OPENREMOTE_HOST}/websocket/events?Realm={realm}&Authorization=Bearer {accessToken}
```

The access token is the realm's service-account token obtained via the client_credentials flow, exactly as used for REST calls today. The token is presented **once, at connection time, in the URL query string**. Treat the token as valid for the connection handshake only; renewal is handled by the reconnect procedure (section 5), not by any in-band refresh.

### 4.2 Message framing

The protocol is text-based JSON with string prefixes:

| Prefix | Direction | Meaning |
|---|---|---|
| `SUBSCRIBE:{json}` | Client → Server | Sent by this service to create a subscription. Payload is an EventSubscription object. |
| `SUBSCRIBED:{json}` | Server → Client | Acknowledgement. Echoes the subscription. Treat the subscription as live only after receiving this. |
| `UNAUTHORIZED:{json}` | Server → Client | The service account is not permitted to make this subscription. Treat as fatal for this realm: alert loudly (see section 8) and do not retry in a tight loop. |
| `TRIGGERED:{json}` | Server → Client | A TriggeredEventSubscription containing one or more matching events. This is the position update path. |

### 4.3 Subscription payload

Subscribe to AttributeEvents scoped to the realm's assets. Indicative shape — **verify the exact filter class names against the OpenRemote version deployed for the target realms**:

```
SUBSCRIBE:{
  "eventType": "attribute",
  "filter": { "filterType": "asset", "attributeNames": ["location"] },
  "subscriptionId": "live-map-{realm}"
}
```

If attribute-name filtering is not supported by the deployed Manager version, subscribe to all AttributeEvents for the realm and discard non-location events on receipt. Discarding client-side is acceptable; the bandwidth cost is minor compared to the polling it replaces.

### 4.4 Event handling

- Parse `TRIGGERED` payloads; extract `assetId`, the location value (GeoJSON point), and the event timestamp.
- Apply events idempotently: if an event's timestamp is older than the stored entry for that asset, discard it (out-of-order protection around reconnect reseeding).
- Ignore events for attributes other than `location` and events that fail to parse; log parse failures at warn with the raw payload truncated.

---

## 5. Connection Lifecycle

### 5.1 Startup sequence (per realm)

1. Obtain a fresh service-account access token for the realm (client_credentials).
2. Execute the snapshot query (section 6.2) and seed the realm's store partition.
3. Open the WebSocket with the token; on open, send the SUBSCRIBE message.
4. Mark the realm feed **LIVE** only after `SUBSCRIBED` is received. Until then the realm is in **SEEDING** state and the endpoint serves snapshot data.

### 5.2 Reconnection

- Reconnect on: socket close, socket error, ping/pong timeout (send pings every `WS_PING_INTERVAL_MS`; consider the connection dead after 2 missed pongs), and on `UNAUTHORIZED` where the cause is token expiry rather than missing permissions.
- **Always obtain a fresh access token before reconnecting.** Never reuse the token from the previous connection — the connection can outlive the token's validity.
- Backoff: exponential with full jitter, base 1 s, cap 60 s, per realm independently. One realm's outage must not affect other realms' feeds.
- On every successful reconnect: re-send the subscription, then reseed the store partition with a fresh snapshot. Events received between socket-open and snapshot-completion are buffered and applied after the seed (with the idempotency rule from 4.4).
- Subscriptions do not survive reconnects. Assume nothing is retained server-side.

### 5.3 Missed events

The event stream has no replay: anything emitted while disconnected is lost. This is acceptable for a live map because the reconnect reseed restores correctness — the store is momentarily stale, never wrong. Do not build a gap-recovery mechanism beyond the snapshot reseed.

---

## 6. In-Memory Position Store

### 6.1 Structure and rules

```
store: Map<realm, Map<assetId, {
  lat: number, lng: number,
  timestamp: string,   // event/datapoint time from OpenRemote (ISO 8601)
  receivedAt: string   // when this service stored it
}>>
```

- **Strict realm partitioning.** A request resolved to realm A must be physically unable to read realm B's partition — pass the partition, not the whole store, to the handler. This endpoint is a cross-tenant data-leak surface.
- **Ephemeral by design:** no persistence, no disk writes, no survival across restarts. Rebuild cost is one snapshot query per realm.
- **Memory bound:** the store holds exactly one entry per asset per realm; growth is bounded by asset count. No eviction logic is required.

### 6.2 Snapshot query

Use the existing OpenRemote REST asset query (as used by the current polling proxy) to fetch current `location` attribute values for the realm's assets in one call. Reuse the current implementation — this is the same query the proxy makes today, executed once per (re)connect instead of once per client poll.

---

## 7. Live-Map Endpoint Changes

- The request/response contract of the existing live-map endpoint is **unchanged**. The mobile app must not require any modification.
- The handler no longer calls OpenRemote. It authenticates the JWT, resolves the realm, and reads the realm's store partition.
- Add two response metadata fields (additive, non-breaking): `feedState` (`LIVE` | `SEEDING` | `DEGRADED`) and `dataAsOf` (the newest `receivedAt` in the partition). The app may ignore them today; they enable staleness UI later.
- `DEGRADED` means the realm's socket is down and reconnection is in progress: serve the last known data with `feedState: DEGRADED` rather than failing the request. Return 5xx only when the partition has never been seeded.

---

## 8. Realm Registry Integration & Failure Handling

- The connection manager derives its set of connections from the Realm Registry: one connection per active realm. Registry changes (realm added, removed, disabled) must start/stop connections without a service restart — hook the same refresh cycle the registry cache already uses.
- `UNAUTHORIZED` on subscribe, or repeated authentication failures on reconnect, indicate a **service-account problem affecting the entire realm**. Per the established policy for service-account failures: log at error, raise an alert, and continue serving `DEGRADED` data. Do not fail silently and do not hot-loop reconnects (apply the backoff cap).
- Metrics to expose per realm: connection state, seconds since last event, seconds since last successful seed, reconnect count, events processed. A realm with an open socket but no events for an abnormal period (relative to its asset reporting cadence) should page the same way a closed socket does.
- Health endpoint: report per-realm feed state so a realm-wide outage is visible at a glance and distinguishable from a whole-service outage.

---

## 9. Multi-Instance Deployment

If the service runs as multiple replicas, each replica maintains its own connections and its own store. OpenRemote then sees realms × replicas connections in total, which remains negligible. Do **not** introduce shared state (e.g. Redis) in this phase; centralising the store is a later optimisation to be taken up only if replica count or memory profile demands it.

---

## 10. Configuration

| Variable | Type | Description |
|---|---|---|
| `WS_PING_INTERVAL_MS` | integer | Interval for client-initiated pings. Default: `30000`. |
| `WS_RECONNECT_BASE_MS` | integer | Reconnect backoff base. Default: `1000`. |
| `WS_RECONNECT_MAX_MS` | integer | Reconnect backoff cap. Default: `60000`. |
| `FEED_STALE_AFTER_MS` | integer | Age of newest `receivedAt` after which a LIVE realm is reported DEGRADED. Default: `120000`. |
| `SNAPSHOT_TIMEOUT_MS` | integer | Timeout for the reseed snapshot query. Default: `15000` (aligned with existing upstream timeout). |

Realm-specific values (Manager host, service-account credentials) come from the Realm Registry as they do for REST calls today; no new per-realm configuration is introduced.

---

## 11. Acceptance Criteria

- With M mobile clients polling the live map for a realm, OpenRemote receives **zero** live-map REST queries in steady state (only the per-connect snapshot and the single WebSocket).
- The mobile app operates unmodified against the new implementation.
- Killing the WebSocket (network partition or Manager restart) results in automatic recovery: fresh token, reconnect with backoff, resubscribe, reseed — with the endpoint serving `DEGRADED` data throughout and no client-visible errors.
- Restarting the service results in a fully seeded store for every active realm before, or immediately after, the endpoint reports `LIVE`.
- Revoking a realm's service account triggers the realm-wide failure alert within one backoff cycle, while other realms' feeds remain `LIVE`.
- A token expiring while a connection is open causes no data loss beyond the reconnect window, and the reconnect uses a newly issued token.
- Under test, a request authenticated against realm A never returns an asset belonging to realm B.

---

## 12. Notes & Open Questions

- Verify the exact EventSubscription / filter JSON shape against the OpenRemote Manager version deployed in each target realm before implementation; the shape in section 4.3 is indicative and Manager versions differ in filter support.
- Confirm how the deployed Manager behaves when the connection's token expires mid-session (some versions close the socket, some keep it open). The reconnect design in section 5 is correct either way, but knowing the behaviour helps interpret production disconnect logs.
- Confirm whether any target realm imposes a WebSocket connection limit per service account.
- The MQTT broker is an alternative event source with per-attribute topics; it is intentionally not used here to avoid introducing a second protocol and credential path. Revisit only if the events WebSocket proves unreliable.
- This connection layer is the natural future ingestion point should route-history persistence ("option 3") ever be adopted; design the event-handling path so a second consumer could be attached, but build nothing for it now.