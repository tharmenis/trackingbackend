import { Request, Response, Router } from "express";

interface PushTokenBody {
  expoPushToken?: unknown;
}

function getAuthenticatedUserId(req: Request): string | null {
  const userIdHeader = req.header("x-user-id");
  if (!userIdHeader || userIdHeader.trim().length === 0) {
    return null;
  }

  return userIdHeader.trim();
}

// Alarm service disabled - push token functionality removed
export function createUsersRouter(): Router {
  const router = Router();

  // Push token endpoint disabled for now
  router.post("/users/push-token", (req: Request, res: Response) => {
    res.status(501).json({ error: "Push token functionality disabled" });
  });

  return router;
}
