# Agent Handoff — Vehicle Tracking Backend (Current Build State)

Knowledge doc for a fresh agent picking up this codebase. Describes what exists, how it fits together, what works, what's disabled, and the known gotchas.

---

## 1. What this project is

A **Node.js/Express (TypeScript) backend proxy** for a fleet/vehicle-tracking mobile app. It:

- Authenticates the backend with an **OpenRemote** IoT instance (Keycloak-managed OAuth2).
- Exposes vehicle asset data (location, speed, heading, online/offline) to the mobile frontend **without ever exposing service-account secrets**.
- Is **multi-tenant**: each client organization maps to its own Keycloak realm + service account, registered in a MySQL "realm registry" with AES-GCM-encrypted secrets.
- Has an (currently disabled) alarm polling + **Expo push notification** pipeline.
- Has a planned route-history feature (designed, not implemented) — see `handoff-specs/route-history.md`.

---

## 2. Current status (what is actually built)

| Area | Status |
|---|---|
| Realm registry (MySQL) + service account token caching | ✅ Working |
| `POST /auth/resolve-realm` (orgSlug → realm config, rate-limited) | ✅ Working |
| `POST /admin/realms` (admin onboarding, bearer-token protected, encrypts secrets) | ✅ Working |
| `POST /api/vehicles` (JWT-validated, realm-scoped asset fetch) | ✅ Working |
| `GET /health` | ✅ Working |
| Alarm endpoints (`/alarms`, acknowledge/resolve) | ⛔ Stubbed — always return `501 "Alarm functionality disabled"` |
| Push token endpoint (`/users/push-token`) | ⛔ Stubbed — always returns `501` |
| Alarm poller + Expo push pipeline | ⛔ Code exists but is commented out in `index.ts` |
| Route history (`GET /api/routes/:assetId`) | 🔜 Not implemented — spec in `handoff-specs/route-history.md` |

> **Important:** `src/index.ts` still imports `./services/auth.service.js`, which **no longer exists** in `src/` (only in `dist/` and referenced by `.backup` files). This is a leftover from the multi-tenant refactor. **The server will not start until this import is removed** — `npm run dev` / `npm start` currently fail unless a stale `dist` exists. The same applies to `alarm.service.ts`, which imports `AuthService` (kept only for tests; the routes that would use it are disabled).

---

## 3. Directory structure

```
src/
├── index.ts                    # Express entry point: env validation, middleware, route mounting, /health
├── env.js                      # dotenv loader (imported first by index.ts)
├── types.ts                    # Shared models: GeoPosition, VehicleStatus, VehicleAsset, Alarm*
├── routes/
│   ├── vehicles.ts             # POST /api/vehicles — uses validateTokenAndExtractRealm middleware
│   ├── users.ts                # POST /users/push-token — stubbed 501
│   ├── alarms.ts               # GET /alarms, PUT /alarms/:id/acknowledge|resolve — stubbed 501
│   └── admin-realms.ts         # POST /admin/realms — admin onboarding
├── middleware/
│   ├── extract-realm-from-token.ts  # JWT validation → sets req.realm (THE auth middleware in use)
│   ├── session-validation.ts        # Older/duplicate middleware (unused, commented out in index.ts)
│   └── rate-limit.ts                # In-memory IP rate limiter for resolve-realm
└── services/
    ├── asset.service.ts        # OpenRemote asset query + parsing → VehicleAsset[]
    ├── asset.service.test.ts   # Vitest tests for parseAsset
    ├── alarm.service.ts        # Alarm fetch/acknowledge/resolve (needs AuthService — see note above)
    ├── alarm-poller.service.ts # Polls OPEN+HIGH alarms, sends push for new ones (disabled)
    ├── push.service.ts         # Expo push sender (sendHighAlarmNotification)
    ├── push-token.store.ts     # In-memory Expo token registry keyed by user id
    ├── asset.service.ts.backup # Stale backup, ignore
    └── auth/
        ├── realm-registry.service.ts         # MySQL CRUD for realms + decrypt secrets
        ├── service-account-token.service.ts  # Per-realm client_credentials token w/ cache (30s buffer)
        ├── encryption.service.ts             # AES-256-GCM encrypt/decrypt (salt:nonce:authTag:cipher)
        └── jwt-utils.ts                      # Old/duplicate JWT helpers (superseded by middleware)
```

Plus root-level: `database-setup.sql` (realms table DDL), `handoff-specs/` (design docs), `SETUP_GUIDE.md` (older setup instructions), `README.md` (older, partially outdated).

---

## 4. Tech stack & dependencies

- **Runtime:** Node.js, Express **5**, TypeScript **6** (strict, ES2020, `moduleResolution: bundler`, ESM-style `.js` import suffixes), compiled to `dist/` via `tsc`.
- **HTTP:** `axios`.
- **Database:** `mysql2` promise pool against MySQL 5.7+/MariaDB 10.2+. **No ORM** — raw SQL.
- **Auth:** `jsonwebtoken` + `jwks-rsa` (RS256 JWT validation), `crypto` for AES-256-GCM.
- **Push:** `expo-server-sdk`.
- **Other:** `cors`, `dotenv`, `chalk`.
- **Dev:** `tsx` (dev runner), `vitest` + `fast-check`.

**Scripts:** `npm run dev` (tsx watch), `npm run build` (tsc), `npm start` (node dist/index.js), `npm test` (vitest).

---

## 5. Environment variables

| Variable | Required | Notes |
|---|---|---|
| `OPENREMOTE_URL` | Yes | Base URL of the OpenRemote instance. Normalized in `index.ts`; Keycloak is assumed at `{OPENREMOTE_URL}/auth`. |
| `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Yes | MySQL connection for the realm registry. `DB_PORT` optional (default 3306). |
| `MASTER_ENCRYPTION_KEY` | Yes | ≥16 chars; key for encrypting/decrypting service-account secrets (scrypt-derived to 32 bytes). |
| `ADMIN_REGISTRY_TOKEN` | Yes (for admin endpoint) | Bearer token checked by `POST /admin/realms`. |
| `KEYCLOAK_BASE_URL` | ⚠️ Gotcha | **Read by `extract-realm-from-token.ts` at module load and required, but never set by `index.ts`** (which derives it from `OPENREMOTE_URL`). If it's absent from `.env`, the auth middleware throws at import time → server crash. Fix pending: pass the derived URL into the middleware/router instead. |
| `PORT` | No | Default 3000. |
| `OPENREMOTE_REALM`, `CLIENT_ID`, `CLIENT_SECRET` | No | Legacy single-realm vars from the old `AuthService` flow — no longer used by the live path. |
| `ALARM_POLL_INTERVAL_MS` | No | Poll interval, default 30000 — unused while poller is disabled. |

---

## 6. Database (realm registry)

`database-setup.sql` creates database `tracking_backend` and table `realms`:

| Column | Type | Notes |
|---|---|---|
| `id` | CHAR(36) PK | Default UUID |
| `realm_name` | VARCHAR(255) UNIQUE | Must match the Keycloak realm name |
| `org_slug` | VARCHAR(255) UNIQUE | What the user types to resolve their org |
| `display_name` | VARCHAR(255) | Optional |
| `service_account_client_id` | VARCHAR(255) | Service user client id for the realm |
| `service_account_secret_enc` | TEXT | **Encrypted** (AES-256-GCM) — never plaintext |
| `enabled` | BOOLEAN | Soft-disable a tenant |
| `created_at` / `updated_at` | TIMESTAMP | Standard bookkeeping |

Indexes on `realm_name`, `org_slug`, `enabled`.

**Secrets note:** the encryption output is `salt:nonce:authTag:ciphertext` (base64 segments). Key derived from `MASTER_ENCRYPTION_KEY` via scrypt with a per-row salt. Decrypt only in memory, immediately before use; never log plaintext.

---

## 7. Request flow (the live path)

1. **`POST /auth/resolve-realm`** — mobile app sends `{ orgSlug }` (no auth). Backend looks up the realm registry, returns `{ realmName, keycloakBaseUrl, jwksUri, clientId }`. Rate-limited (10 req/min/IP). 404 on unknown slug.
2. Mobile app authenticates the user **directly against Keycloak** (backend never mints/refreshes user tokens).
3. **Authenticated requests** (e.g. `POST /api/vehicles`) carry the user's Bearer JWT.
4. `validateTokenAndExtractRealm` middleware (in `extract-realm-from-token.ts`):
   - Checks `Authorization: Bearer <token>`.
   - Decodes **without verifying** to read `iss`, rejects if the issuer isn't under `KEYCLOAK_BASE_URL`, and extracts the realm from `/realms/{realm}`.
   - Verifies RS256 signature against that realm's **cached JWKS** (one `jwks-rsa` client per realm, cached with rate limiting).
   - Pins the issuer during `jwt.verify`, re-derives the realm from the **verified** payload, sets `req.realm`.
   - Any failure → `401` (expired/invalid → same 401).
5. Handler (e.g. `vehicles.ts`) checks `req.realm`, then:
   - `serviceAccountTokenService.getTokenForRealm(realm)` → realm service-account token via `client_credentials` (cached in memory until 30s before expiry; realm not found/disabled → error).
   - `assetService.fetchVehicles(realm, token)` → `POST {OPENREMOTE_URL}/api/{realm}/asset/query` with `types: ["ThingAsset","CarAsset","VehicleAsset"]`, parses each asset into `VehicleAsset[]` (GeoJSON `[lng,lat]` → `{lat,lng}`, speed, direction/heading, online if last update within 5 min). Errors → `502`.

**Note on multi-tenancy/isolation:** realm scoping is derived from the *verified token's issuer*, never from client input — this is the intended cross-tenant isolation mechanism.

---

## 8. Patterns to follow when adding a route

Routers are **factory functions** (`createVehiclesRouter(...)`) mounted in `index.ts`, and auth is applied **per-route**:

```ts
// src/routes/vehicles.ts — the template
export function createVehiclesRouter(assetService, serviceAccountTokenService): Router {
  const router = Router();
  router.post("/vehicles", validateTokenAndExtractRealm, async (req, res) => {
    if (!req.realm) return res.status(401).json({ error: "Realm not found in token" });
    const serviceAccountToken = await serviceAccountTokenService.getTokenForRealm(req.realm);
    // ... call OpenRemote with the realm-scoped token
  });
  return router;
}
```

To add a route: create a factory in `src/routes/`, mount it in `src/index.ts` (`app.use("/api", createXxxRouter(...))`), and attach `validateTokenAndExtractRealm` to any handler that needs auth. `req.realm` is typed globally via `declare global` in the middleware file.

**Expected error semantics** (from the specs): `401` → re-login; `503` → upstream/service-account unavailable; `404` → unknown resource; keep them distinct so the app reacts correctly.

---

## 9. Tests

- `src/services/asset.service.test.ts` — `parseAsset` unit tests (location, status threshold, direction/heading fallback).
- `src/services/alarm.service.test.ts` — AlarmService acknowledge/resolve (uses a mocked `AuthService`).

Run with `npm test` (vitest). No integration tests, no test DB setup.

---

## 10. Known gotchas / cleanup items

1. **`index.ts` imports a deleted `auth.service.js`** → server won't start. Remove the import and instantiation (`AuthService`, `assetService` constructor doesn't need it). `alarm.service.ts` still imports it too.
2. **`KEYCLOAK_BASE_URL` env mismatch** → the auth middleware throws at load if the env var is missing; `index.ts` never sets it (it derives the base from `OPENREMOTE_URL` and even normalizes it). The two will disagree unless the env var is set and matches. Best fix: pass the derived URL into the middleware/router rather than reading `process.env` at module load.
3. **README.md / SETUP_GUIDE.md are partially outdated** — they describe the old single-realm `AuthService` flow (client id/secret in `.env`). The realm-registry flow supersedes this.
4. `src/services/asset.service.ts.backup` and `index.ts.backup` (if present) are stale; ignore/remove.
5. `session-validation.ts` + `jwt-utils.ts` are superseded by `extract-realm-from-token.ts` — currently unused, kept around. Don't extend them; extend the live middleware.
6. Alarm/push code (`AlarmService`, poller, push) depends on `AuthService` (deleted) — when re-enabling, rewire it to the realm-scoped `ServiceAccountTokenService` and per-realm tokens.

---

## 11. Planned / designed but not built

- **Route history** — full spec in `handoff-specs/route-history.md`. `GET /api/routes/{assetId}?from&to` proxying a custom OpenRemote layer's pre-segmented trips (`/custom/trips/{imei}`), assetId→imei resolution, caching, range caps, realm scoping. Auth: same `validateTokenAndExtractRealm` middleware (mounted under `/api`).
- **Re-enable alarms + push** — endpoints, poller, push-token store exist but are disabled in `index.ts`.
