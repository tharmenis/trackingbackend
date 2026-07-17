import { Router } from "express";
export function createAuthRouter(registry) {
    const router = Router();
    router.post("/resolve-realm", async (req, res) => {
        const orgSlug = req.body?.orgSlug;
        console.info("resolve-realm request", {
            orgSlug,
            hasBody: req.body != null,
        });
        if (!orgSlug || typeof orgSlug !== "string") {
            console.warn("resolve-realm invalid request", { orgSlug });
            return res.status(400).json({ error: "invalid_request" });
        }
        const realm = registry.findByOrgSlug(orgSlug);
        if (!realm) {
            console.warn("resolve-realm unknown organization", { orgSlug });
            return res.status(404).json({ error: "unknown_organization" });
        }
        // For now, keycloakBaseUrl is derived from OPENREMOTE_URL environment var
        // For real deployments the realm record should carry its own keycloak URL.
        const keycloakBaseUrl = process.env.OPENREMOTE_URL
            ? `${process.env.OPENREMOTE_URL}/auth`
            : "";
        const jwksUri = keycloakBaseUrl
            ? `${keycloakBaseUrl}/realms/${realm.realmName}/protocol/openid-connect/certs`
            : "";
        const publicClientId = process.env.PUBLIC_CLIENT_ID;
        if (!publicClientId) {
            console.error("resolve-realm missing public client id", {
                realmName: realm.realmName,
                orgSlug: realm.orgSlug,
                keycloakBaseUrl,
            });
            return res.status(500).json({ error: "missing_public_client_id" });
        }
        const payload = {
            realmName: realm.realmName,
            keycloakBaseUrl,
            jwksUri,
            clientId: publicClientId,
        };
        console.info("resolve-realm response", {
            realmName: realm.realmName,
            orgSlug: realm.orgSlug,
            keycloakBaseUrl,
            jwksUri,
            clientId: publicClientId,
        });
        return res.json(payload);
    });
    return router;
}
export default createAuthRouter;
