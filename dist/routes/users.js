import { Router } from "express";
function getAuthenticatedUserId(req) {
    const userIdHeader = req.header("x-user-id");
    if (!userIdHeader || userIdHeader.trim().length === 0) {
        return null;
    }
    return userIdHeader.trim();
}
// Alarm service disabled - push token functionality removed
export function createUsersRouter() {
    const router = Router();
    // Push token endpoint disabled for now
    router.post("/users/push-token", (req, res) => {
        res.status(501).json({ error: "Push token functionality disabled" });
    });
    return router;
}
