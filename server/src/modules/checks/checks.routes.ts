import {
  checkUpdateSchema,
  checklistKindSchema,
  isChecklistItem,
  temperatureLogSchema,
} from "@velvet-cakes/shared";
import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { getDailyChecks, logTemperature, setCheck, todayInPerth } from "./checks.service.js";

export const checksRouter = Router();

// Anyone who works at the venue can see and do the daily checks
checksRouter.get(
  "/venues/:venueId/checks",
  requireAuth,
  requireRole("STAFF"),
  async (req, res) => {
    // Today by default; ?date=YYYY-MM-DD shows an earlier day's record
    const date = z.iso.date().safeParse(req.query.date);
    res.json(await getDailyChecks(req.params.venueId, date.success ? date.data : todayInPerth()));
  },
);

checksRouter.put(
  "/venues/:venueId/checks/:kind/:item",
  requireAuth,
  requireRole("STAFF"),
  validate(checkUpdateSchema),
  async (req, res) => {
    const kind = checklistKindSchema.safeParse(req.params.kind);

    if (!kind.success || !isChecklistItem(kind.data, req.params.item)) {
      res.status(404).json({ error: "Checklist item not found" });
      return;
    }

    res.json(
      await setCheck(req.params.venueId, kind.data, req.params.item, req.body.done, res.locals.user.id),
    );
  },
);

checksRouter.post(
  "/venues/:venueId/temperatures",
  requireAuth,
  requireRole("STAFF"),
  validate(temperatureLogSchema),
  async (req, res) => {
    res.status(201).json(await logTemperature(req.params.venueId, req.body, res.locals.user.id));
  },
);
