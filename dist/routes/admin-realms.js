import { Router } from "express";
import { RealmRegistryService } from "../services/auth/realm-registry.service.js";
import { encrypt } from "../services/auth/encryption.service.js";
export function createAdminRealmsRouter() {
    const router = Router();
    const realmRegistryService = new RealmRegistryService();
    // Admin authentication middleware
    const authenticateAdmin = (req, res, next) => {
        const authHeader = req.header("Authorization");
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({ error: "Missing or invalid admin token" });
        }
        const token = authHeader.substring(7); // Remove "Bearer " prefix
        const expectedToken = process.env.ADMIN_REGISTRY_TOKEN;
        if (!expectedToken || token !== expectedToken) {
            return res.status(401).json({ error: "Invalid admin token" });
        }
        next();
    };
    // POST /admin/realms - Onboard a new realm
    router.post("/admin/realms", authenticateAdmin, async (req, res) => {
        try {
            const { realmName, orgSlug, displayName, serviceAccountClientId, serviceAccountSecret, enabled } = req.body;
            // Validate required fields
            if (!realmName || typeof realmName !== "string") {
                return res.status(400).json({ error: "realmName is required" });
            }
            if (!orgSlug || typeof orgSlug !== "string") {
                return res.status(400).json({ error: "orgSlug is required" });
            }
            if (!serviceAccountClientId || typeof serviceAccountClientId !== "string") {
                return res.status(400).json({ error: "serviceAccountClientId is required" });
            }
            if (!serviceAccountSecret || typeof serviceAccountSecret !== "string") {
                return res.status(400).json({ error: "serviceAccountSecret is required" });
            }
            // Encrypt the service account secret
            const encryptedSecret = encrypt(serviceAccountSecret, process.env.MASTER_ENCRYPTION_KEY || "");
            // Upsert the realm
            const realm = await realmRegistryService.upsertRealm({
                realmName,
                orgSlug,
                displayName,
                serviceAccountClientId,
                serviceAccountSecretEnc: encryptedSecret,
                enabled: enabled !== undefined ? enabled : true
            });
            // Return the saved realm data (without the plaintext secret)
            res.status(201).json({
                id: realm.id,
                realmName: realm.realmName,
                orgSlug: realm.orgSlug,
                displayName: realm.displayName,
                serviceAccountClientId: realm.serviceAccountClientId,
                enabled: realm.enabled,
                createdAt: realm.createdAt,
                updatedAt: realm.updatedAt
            });
        }
        catch (error) {
            console.error("Error onboarding realm:", error);
            if (error instanceof Error && error.message.includes("duplicate")) {
                return res.status(409).json({ error: "Realm already exists" });
            }
            res.status(500).json({ error: "Internal server error" });
        }
    });
    return router;
}
