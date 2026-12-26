import { unavailabilitySchema } from "@velvet-cakes/shared";
import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  addUnavailability,
  listUnavailability,
  removeUnavailability,
  todayInPerth,
} from "./availability.service.js";

export const availabilityRouter = Router();

availabilityRouter.get("/me/unavailability", requireAuth, async (_req, res) => {
  res.json(await listUnavailability(res.locals.user.id));
});

availabilityRouter.post(
  "/me/unavailability",
  requireAuth,
  validate(unavailabilitySchema),
  async (req, res) => {
    if (req.body.date < todayInPerth()) {
      const message = "Choose today or a later date";
      res.status(400).json({ error: message, fields: { date: [message] } });
      return;
    }

    res.status(201).json(await addUnavailability(res.locals.user.id, req.body));
  },
);

availabilityRouter.delete(
  "/me/unavailability/:id",
  requireAuth,
  async (req, res) => {
    if (!(await removeUnavailability(res.locals.user.id, req.params.id))) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    res.status(204).end();
  },
);
