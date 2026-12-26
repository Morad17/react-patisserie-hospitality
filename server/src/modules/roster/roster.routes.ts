import { shiftSchema, weekBodySchema, weekSchema } from "@velvet-cakes/shared";
import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  checkStaffCanWork,
  copyPreviousWeek,
  createShift,
  deleteShift,
  findShift,
  getMyShifts,
  getRoster,
  publishWeek,
  updateShift,
} from "./roster.service.js";

export const rosterRouter = Router();

rosterRouter.get(
  "/venues/:venueId/roster",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    const week = weekSchema.safeParse(req.query.week);

    if (!week.success) {
      res.status(400).json({
        error: "Choose a week starting on a Monday, e.g. ?week=2027-03-01",
      });
      return;
    }

    res.json(await getRoster(req.params.venueId, week.data));
  },
);

rosterRouter.post(
  "/venues/:venueId/shifts",
  requireAuth,
  requireRole("MANAGER"),
  validate(shiftSchema),
  async (req, res) => {
    const problem = await checkStaffCanWork(req.params.venueId, req.body);

    if (problem) {
      res.status(400).json({ error: problem, fields: { userId: [problem] } });
      return;
    }

    res.status(201).json(await createShift(req.params.venueId, req.body));
  },
);

rosterRouter.put(
  "/venues/:venueId/shifts/:shiftId",
  requireAuth,
  requireRole("MANAGER"),
  validate(shiftSchema),
  async (req, res) => {
    if (!(await findShift(req.params.venueId, req.params.shiftId))) {
      res.status(404).json({ error: "Shift not found" });
      return;
    }

    const problem = await checkStaffCanWork(req.params.venueId, req.body);

    if (problem) {
      res.status(400).json({ error: problem, fields: { userId: [problem] } });
      return;
    }

    res.json(await updateShift(req.params.shiftId, req.body));
  },
);

rosterRouter.delete(
  "/venues/:venueId/shifts/:shiftId",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    if (!(await findShift(req.params.venueId, req.params.shiftId))) {
      res.status(404).json({ error: "Shift not found" });
      return;
    }

    await deleteShift(req.params.shiftId);
    res.status(204).end();
  },
);

rosterRouter.post(
  "/venues/:venueId/roster/copy-previous",
  requireAuth,
  requireRole("MANAGER"),
  validate(weekBodySchema),
  async (req, res) => {
    const result = await copyPreviousWeek(req.params.venueId, req.body.week);

    if ("error" in result) {
      res.status(409).json({ error: result.error });
      return;
    }

    res.json(result);
  },
);

rosterRouter.post(
  "/venues/:venueId/roster/publish",
  requireAuth,
  requireRole("MANAGER"),
  validate(weekBodySchema),
  async (req, res) => {
    res.json(await publishWeek(req.params.venueId, req.body.week));
  },
);

rosterRouter.get("/me/shifts", requireAuth, async (_req, res) => {
  res.json(await getMyShifts(res.locals.user.id));
});
