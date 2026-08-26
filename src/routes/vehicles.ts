import { Router, Request, Response } from "express";
import { AssetService } from "../services/asset.service.js";
import { ServiceAccountTokenService } from "../services/auth/service-account-token.service.js";
import { validateTokenAndExtractRealm } from "../middleware/extract-realm-from-token.js";
import { createCachedVehicleFetcher } from "../services/vehicle-position-cache.service.js";

export function createVehiclesRouter(assetService: AssetService, serviceAccountTokenService: ServiceAccountTokenService): Router {
  const router = Router();

  // Cache is constructed once at module/factory scope (not per request) so a
  // single cache instance is shared across all requests (spec 8).
  const cachedFetchVehicles = createCachedVehicleFetcher(
    assetService.fetchVehicles.bind(assetService)
  );

  router.post("/vehicles", validateTokenAndExtractRealm, async (req: Request, res: Response) => {
    try {
      if (!req.realm) {
        return res.status(401).json({ error: "Realm not found in token" });
      }
      
      // For testing purposes, we'll simulate this:
      const realmFromToken = req.realm; // This comes from middleware in production
      
      // Get realm-scoped service account token
      const serviceAccountToken = await serviceAccountTokenService.getTokenForRealm(realmFromToken);
      
      // Fetch vehicles using realm-scoped token (cached + de-duplicated per realm)
      const vehicles = await cachedFetchVehicles(realmFromToken, serviceAccountToken);
      
      res.json(vehicles);
    } catch (error) {
      console.error("Error fetching vehicles:", error);
      const message = error instanceof Error ? error.message : "Unknown error fetching vehicles";
      res.status(502).json({ error: message });
    }
  });

  return router;
}
