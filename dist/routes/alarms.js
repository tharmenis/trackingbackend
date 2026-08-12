import { Router } from "express";
// Alarm service disabled - all alarm endpoints disabled
export function createAlarmsRouter() {
    const router = Router();
    router.get("/alarms", async (_req, res) => {
        res.status(501).json({ error: "Alarm functionality disabled" });
    });
    router.put("/alarms/:id/acknowledge", async (req, res) => {
        res.status(501).json({ error: "Alarm functionality disabled" });
    });
    router.put("/alarms/:id/resolve", async (req, res) => {
        res.status(501).json({ error: "Alarm functionality disabled" });
    });
    return router;
}
