import { Router, Request, Response } from "express";
import { AssetService } from "../services/asset.service.js";
import { RealmRegistry } from "../services/realm-registry.js";
import { decodeJwtPayload, extractBearerToken, getRealmNameFromIssuer } from "../services/tenant-context.js";

export function createVehiclesRouter(assetService: AssetService, registry: RealmRegistry): Router {
  const router = Router();

  router.post("/vehicles", async (req: Request, res: Response) => {
    try {
      const token = extractBearerToken(req.header("authorization"));
      if (!token) {
        return res.status(401).json({ error: "missing_bearer_token" });
      }

      const payload = decodeJwtPayload(token);
      if (!payload) {
        return res.status(401).json({ error: "invalid_access_token" });
      }

      const realmName = getRealmNameFromIssuer(payload.iss);
      if (!realmName) {
        return res.status(401).json({ error: "missing_realm_context" });
      }

      const realm = registry.findByRealmName(realmName);
      if (!realm) {
        return res.status(403).json({ error: "unknown_or_disabled_realm" });
      }

      const vehicles = await assetService.fetchVehiclesForRealm(realm);
      res.json(vehicles);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error fetching vehicles";
      res.status(502).json({ error: message });
    }
  });

  return router;
}
