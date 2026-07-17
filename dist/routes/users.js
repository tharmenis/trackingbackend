import { Router } from "express";
import { getUserIdentityFromTokenPayload, resolveTenantContextFromRequest, TenantAuthError } from "../services/tenant-auth.js";
export function createUsersRouter(pushTokenStore, registry) {
    const router = Router();
    router.post("/users/push-token", async (req, res) => {
        try {
            const context = await resolveTenantContextFromRequest(req.header("authorization"), registry);
            const userId = getUserIdentityFromTokenPayload(context.tokenPayload);
            const expoPushToken = req.body?.expoPushToken;
            if (typeof expoPushToken !== "string" || expoPushToken.trim().length === 0) {
                res.status(400).json({ error: "expoPushToken is required" });
                return;
            }
            pushTokenStore.upsert(`${context.realm.realmName}:${userId}`, expoPushToken.trim());
            res.status(204).send();
        }
        catch (error) {
            if (error instanceof TenantAuthError) {
                res.status(error.statusCode).json({ error: error.errorCode });
                return;
            }
            const message = error instanceof Error ? error.message : "Failed to store push token";
            res.status(400).json({ error: message });
        }
    });
    return router;
}
