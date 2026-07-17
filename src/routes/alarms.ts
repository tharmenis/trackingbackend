import { Request, Response, Router } from "express";
import { AlarmService } from "../services/alarm.service.js";
import { RealmRegistry } from "../services/realm-registry.js";
import { getUserIdentityFromTokenPayload, resolveTenantContextFromRequest, TenantAuthError } from "../services/tenant-auth.js";

interface AlarmQuery {
  status?: string;
  severity?: string;
}

export function createAlarmsRouter(alarmService: AlarmService, registry: RealmRegistry): Router {
  const router = Router();

  router.get("/alarms", async (req: Request<unknown, unknown, unknown, AlarmQuery>, res: Response) => {
    try {
      const context = await resolveTenantContextFromRequest(req.header("authorization"), registry);
      const alarms = await alarmService.fetchAlarmsForRealm(context.realm, {
        status: req.query.status,
        severity: req.query.severity,
      });
      res.json(alarms);
    } catch (error) {
      if (error instanceof TenantAuthError) {
        res.status(error.statusCode).json({ error: error.errorCode });
        return;
      }
      const message = error instanceof Error ? error.message : "Unknown error fetching alarms";
      res.status(502).json({ error: message });
    }
  });

  router.put("/alarms/:id/acknowledge", async (req: Request<{ id: string }>, res: Response) => {
    try {
      const context = await resolveTenantContextFromRequest(req.header("authorization"), registry);
      const result = await alarmService.acknowledgeAlarmForRealm(req.params.id, context.realm, getUserIdentityFromTokenPayload(context.tokenPayload));
      res.json(result ?? { status: "acknowledged" });
    } catch (error) {
      if (error instanceof TenantAuthError) {
        res.status(error.statusCode).json({ error: error.errorCode });
        return;
      }
      console.error("Acknowledge alarm failed", error);
      const message = error instanceof Error ? error.message : "Unknown error acknowledging alarm";
      res.status(502).json({ error: message });
    }
  });

  router.put("/alarms/:id/resolve", async (req: Request<{ id: string }>, res: Response) => {
    try {
      const context = await resolveTenantContextFromRequest(req.header("authorization"), registry);
      const result = await alarmService.resolveAlarmForRealm(req.params.id, context.realm, getUserIdentityFromTokenPayload(context.tokenPayload));
      res.json(result ?? { status: "resolved" });
    } catch (error) {
      if (error instanceof TenantAuthError) {
        res.status(error.statusCode).json({ error: error.errorCode });
        return;
      }
      const message = error instanceof Error ? error.message : "Unknown error resolving alarm";
      res.status(502).json({ error: message });
    }
  });

  return router;
}
