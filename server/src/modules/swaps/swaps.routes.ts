import { swapDecisionSchema, swapRequestSchema } from "@velvet-cakes/shared";
import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  cancelSwapRequest,
  createSwapRequest,
  decideSwapRequest,
  eligibleColleagues,
  findOwnUpcomingShift,
  listVenueSwapRequests,
} from "./swaps.service.js";

export const swapsRouter = Router();

// Staff: who could take this shift of mine?
swapsRouter.get("/me/shifts/:shiftId/swap-candidates", requireAuth, async (req, res) => {
  const shift = await findOwnUpcomingShift(res.locals.user.id, req.params.shiftId);

  if (!shift) {
    res.status(404).json({ error: "Shift not found" });
    return;
  }

  res.json(await eligibleColleagues(shift, res.locals.user.id));
});

// Staff: ask to swap
swapsRouter.post("/me/swap-requests", requireAuth, validate(swapRequestSchema), async (req, res) => {
  const result = await createSwapRequest(res.locals.user.id, req.body);

  if ("error" in result) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  res.status(201).json(result.request);
});

// Staff: cancel my own waiting request
swapsRouter.post("/me/swap-requests/:id/cancel", requireAuth, async (req, res) => {
  if (!(await cancelSwapRequest(res.locals.user.id, req.params.id))) {
    res.status(404).json({ error: "Swap request not found" });
    return;
  }

  res.status(204).end();
});

// Managers: waiting requests at this venue
swapsRouter.get(
  "/venues/:venueId/swap-requests",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    res.json(await listVenueSwapRequests(req.params.venueId));
  },
);

// Managers: approve or decline
swapsRouter.post(
  "/venues/:venueId/swap-requests/:id/decision",
  requireAuth,
  requireRole("MANAGER"),
  validate(swapDecisionSchema),
  async (req, res) => {
    const status = await decideSwapRequest(
      req.params.venueId,
      req.params.id,
      req.body.approve,
      res.locals.user.id,
    );

    if (!status) {
      res.status(404).json({ error: "Swap request not found" });
      return;
    }

    res.json({ status });
  },
);
