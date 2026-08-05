# Technical handover — Backend authentication (multi-tenant support)

| | |
|---|---|
| **Status** | In development |
| **Prepared for** | Backend engineer / coding agent |
| **Scope** | Server-side authentication and realm/service-account handling only. Alert polling and push notification dispatch are already implemented separately and are out of scope for this handover. |

---

## 1. Purpose

Replace the current hardcoded single realm and single service user with support for multiple realms, each with its own OpenRemote service account. The backend resolves which realm a mobile user belongs to before login, validates that user's session on every request afterward, and uses a per-realm service account for all actual OpenRemote API calls (map data, alerts, route history). The mobile user's own token is never forwarded to OpenRemote.

**Token issuance stays client-side.** The mobile app authenticates and refreshes tokens directly against Keycloak — the backend never proxies, issues, or mints tokens on the user's behalf. The backend's only job with respect to the user's token is validating it (see section 4).

---

## 2. Realm registry

A new table holding one row per client organization/realm.

| Column | Type | Notes |
|---|---|---|
| `id` | UUID / serial | Primary key |
| `realm_name` | string, unique | Must exactly match the realm name in Keycloak/OpenRemote |
| `org_slug` | string, unique | What the mobile user types on first launch to identify their organization |
| `display_name` | string | Human-friendly name, for internal/admin use |
| `service_account_client_id` | string | OpenRemote/Keycloak service user client ID for this realm |
| `service_account_secret_enc` | bytea/blob | Encrypted secret — see section 5, never stored in plaintext |
| `enabled` | boolean | Allows disabling a tenant without deleting its data |
| `created_at` / `updated_at` | timestamp | Standard bookkeeping |

---

## 3. Realm registry caching

The registry is read on nearly every request — to resolve the realm resolution endpoint, validate a token's issuer, and look up service account credentials. At the current scale (a handful of tenants), reading it fresh each time is fine. Once past a handful of realms, cache it in memory with a periodic refresh (or an explicit invalidation on admin updates) rather than hitting the database on every single request.

---

## 4. Realm resolution endpoint

Used by the mobile app before login to determine which realm/Keycloak endpoint to authenticate against.

```
POST /auth/resolve-realm
Request:  { "orgSlug": "acme" }

Response (200):
{
  "realmName": "acme",
  "keycloakBaseUrl": "https://your-openremote-host/auth",
  "jwksUri": "https://your-openremote-host/auth/realms/acme/protocol/openid-connect/certs",
  "clientId": "mobile-app"
}

Response (404): { "error": "unknown_organization" }
```

- Looks up `org_slug` in the realm registry
- Returns 404 (not a partial/leaky error) if the slug doesn't match an enabled realm
- `clientId` is returned here rather than hardcoded on the mobile side, so it can be changed per realm without a mobile app release, if ever needed
- `jwksUri` is derived from the resolved realm and Keycloak base URL, so the backend stays the source of truth for the realm's JWKS endpoint
- This endpoint does not require authentication (the user isn't logged in yet at this point) — rate-limit it to prevent slug enumeration

---

## 5. Session validation

On every authenticated request from the mobile app:

- Validate the access token's signature against the issuing realm's public keys
- Validate expiry (`exp` claim)
- Validate the issuer (`iss` claim) matches a known, enabled realm in the registry — reject tokens from unrecognized or disabled realms
- Do not rely on the token alone for long-lived trust; if a stronger guarantee is needed later, token introspection against Keycloak is the fallback, at the cost of an extra round-trip per request

If validation fails, reject with 401 and let the mobile app route the user back to login — do not attempt to silently proceed with degraded access.

**JWKS handling.** Local signature validation requires each realm's public signing keys, fetched from that realm's OIDC discovery/JWKS endpoint. These must be cached per realm (not fetched on every request) with a refresh path for key rotation — if an incoming token's `kid` isn't found in the cached key set, refetch the JWKS once before rejecting, rather than rejecting immediately on a stale cache.

---

## 6. Service account handling

For every OpenRemote API call the backend makes (map data, alerts, route history):

- Resolve the caller's realm from their validated token (see section 5)
- Look up that realm's service account credentials in the registry
- Obtain an OpenRemote access token via the `client_credentials` grant using those credentials
- Cache the resulting token in memory (keyed by realm) and reuse it until near expiry, rather than re-authenticating on every request
- Use this service account token — never the mobile user's own token — for the actual call to OpenRemote

**Failure handling.** If a realm's stored service account credentials are wrong, revoked, or the client_credentials call otherwise fails, this affects every user in that realm simultaneously — not just one request. This should be logged/alerted loudly (it's a tenant-wide outage, not a transient per-request error) rather than failing silently and only surfacing as scattered downstream errors. On the response side, these failures should map to a distinct error condition the mobile app can recognize as "service unavailable" rather than "your session is invalid" — see the corresponding note added to the mobile handover.

---

## 7. Secrets handling

No secrets manager is in place yet, so:

- Generate one master encryption key and store it outside the database — as a deployment environment variable or equivalent platform secret injection, never in a table that would be backed up alongside the data it protects
- Encrypt each service account secret with that key (AES-GCM recommended) before writing to `service_account_secret_enc`
- Decrypt only in memory, only immediately before use in the client_credentials request — never log the decrypted value
- Structure code so this can later be swapped for a secrets-manager reference (e.g. a `secret_ref` string instead of an encrypted blob) without changing the registry table's shape significantly

---

## 8. Cross-tenant data isolation

Every query behind the map, alerts, and route-history endpoints must be scoped to the realm resolved from the caller's validated token — never to "all data" with realm filtering added as an afterthought. A bug here isn't cosmetic; it's a data leak between different client organizations. Worth a deliberate check (code review or test coverage) that realm scoping is enforced at the query layer, not just assumed from context.

---

## 9. Attribution for writes

Some actions (e.g. acknowledging an alert) are written to OpenRemote through the shared service account, which means OpenRemote itself won't reflect which specific user performed the action. The backend must separately log the authenticated user's identity alongside any such write, so attribution isn't lost.

---

## 10. Admin-side realm onboarding

New realms can be onboarded through a protected internal admin endpoint instead of a manual DB insert.

**Endpoint**

- `POST /admin/realms`
- Authentication: `Authorization: Bearer <ADMIN_REGISTRY_TOKEN>`
- Request body:
  - `realmName`
  - `orgSlug`
  - `serviceAccountClientId`
  - `serviceAccountSecret`
  - `displayName` optional
  - `enabled` optional, defaults to `true`

**Behavior**

- Validates the bearer token against the `ADMIN_REGISTRY_TOKEN` environment variable
- Validates required fields and returns `400` for invalid payloads
- Encrypts `serviceAccountSecret` using the existing `MASTER_ENCRYPTION_KEY`
- Upserts the realm row by `realmName`
- Returns the saved realm data without exposing the plaintext secret

Each new realm still requires:

- The realm itself created in OpenRemote/Keycloak
- A service user (service account) created for that realm, with least-privilege roles
- A public OAuth client configured for the mobile app in that realm: client authentication off, Standard flow on, Direct access grants off, PKCE method `S256`, with the app's redirect URI registered, and `offline_access` enabled as a default client scope
- A corresponding row added to the realm registry through the internal admin endpoint
- A mobile user created in Keycloak under that realm

**Sample curl**

curl -X POST "http://localhost:3000/admin/realms" \
  -H "Authorization: Bearer YOUR_ADMIN_REGISTRY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "realmName": "acme",
    "orgSlug": "acme",
    "displayName": "Acme Corp",
    "serviceAccountClientId": "acme-service-account",
    "serviceAccountSecret": "super-secret-value",
    "enabled": true
  }'

## 11. Explicitly out of scope

- Alert polling mechanism and push notification dispatch — already implemented, being tested separately
- Per-user permission differences within a realm — confirmed not needed; all users in a realm share identical visibility

---

## 12. Open items to confirm while implementing

- Whether token introspection (vs. local signature/expiry validation only) is needed for session validation, or local validation is sufficient for now
- Exact rate-limiting approach for the unauthenticated `/auth/resolve-realm` endpoint
- Whether realm onboarding gets a lightweight internal tool now or stays a manual process until there are enough tenants to justify one