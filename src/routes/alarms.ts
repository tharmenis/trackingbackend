import { Request, Response, Router } from "express";

interface AlarmQuery {
  status?: string;
  severity?: string;
}

// Alarm service disabled - all alarm endpoints disabled
export function createAlarmsRouter(): Router {
  const router = Router();

  router.get("/alarms", async (_req: Request<unknown, unknown, unknown, AlarmQuery>, res: Response) => {
    res.status(501).json({ error: "Alarm functionality disabled" });
  });

  router.put("/alarms/:id/acknowledge", async (req: Request<{ id: string }>, res: Response) => {
    res.status(501).json({ error: "Alarm functionality disabled" });
  });

  router.put("/alarms/:id/resolve", async (req: Request<{ id: string }>, res: Response) => {
    res.status(501).json({ error: "Alarm functionality disabled" });
  });

  return router;
}
