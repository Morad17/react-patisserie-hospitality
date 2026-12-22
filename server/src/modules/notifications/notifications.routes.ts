import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { listNotifications, markAsRead } from "./notifications.service.js";

export const notificationsRouter = Router();

notificationsRouter.get("/notifications", requireAuth, async (_req, res) => {
  res.json(await listNotifications(res.locals.user.id));
});

notificationsRouter.patch(
  "/notifications/:id/read",
  requireAuth,
  async (req, res) => {
    const found = await markAsRead(res.locals.user.id, req.params.id);

    if (!found) {
      res.status(404).json({ error: "Notification not found" });
      return;
    }

    res.status(204).end();
  },
);
