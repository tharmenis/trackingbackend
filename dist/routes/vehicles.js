import { Router } from "express";
import { decodeJwtPayload, extractBearerToken, getRealmNameFromIssuer } from "../services/tenant-context.js";
export function createVehiclesRouter(feedService, registry) {
    const router = Router();
    router.post("/vehicles", async (req, res) => {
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
            if (!feedService.hasSeed(realm.realmName)) {
                return res.status(503).json({ error: "feed_not_ready" });
            }
            const summary = feedService.getRealmSummary(realm.realmName);
            const vehicles = feedService.getAssetsForRealm(realm.realmName);
            if (summary.feedState) {
                res.setHeader("X-Feed-State", summary.feedState);
            }
            if (summary.dataAsOf) {
                res.setHeader("X-Data-As-Of", summary.dataAsOf);
            }
            console.log("/api/vehicles result", {
                realmName: realm.realmName,
                feedState: summary.feedState,
                dataAsOf: summary.dataAsOf,
                assetCount: vehicles.length,
                sample: vehicles.slice(0, 5).map((vehicle) => ({
                    id: vehicle.id,
                    location: {
                        location_lat: vehicle.location?.lat,
                        location_lng: vehicle.location?.lng,
                    },
                    lastUpdated: vehicle.lastUpdated,
                })),
            });
            res.json(vehicles);
        }
        catch (error) {
            const message = error instanceof Error ? error.message : "Unknown error fetching vehicles";
            res.status(502).json({ error: message });
        }
    });
    return router;
}
