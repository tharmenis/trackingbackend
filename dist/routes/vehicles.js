import { Router } from "express";
import { validateTokenAndExtractRealm } from "../middleware/extract-realm-from-token.js";
export function createVehiclesRouter(assetService, serviceAccountTokenService) {
    const router = Router();
    router.post("/vehicles", validateTokenAndExtractRealm, async (req, res) => {
        try {
            if (!req.realm) {
                return res.status(401).json({ error: "Realm not found in token" });
            }
            // For testing purposes, we'll simulate this:
            const realmFromToken = req.realm; // This comes from middleware in production
            // Get realm-scoped service account token
            const serviceAccountToken = await serviceAccountTokenService.getTokenForRealm(realmFromToken);
            // Fetch vehicles using realm-scoped token
            const vehicles = await assetService.fetchVehicles(realmFromToken, serviceAccountToken);
            console.log(vehicles);
            res.json(vehicles);
        }
        catch (error) {
            console.error("Error fetching vehicles:", error);
            const message = error instanceof Error ? error.message : "Unknown error fetching vehicles";
            res.status(502).json({ error: message });
        }
    });
    return router;
}
