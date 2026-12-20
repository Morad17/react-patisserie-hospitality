import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import {
  listMembers,
  listMemberships,
  listVenuesForUser,
} from "./venues.service.js";

export const venuesRouter = Router();

venuesRouter.get("/me", requireAuth, async (_req, res) => {
  const { id, name, email } = res.locals.user;
  const memberships = await listMemberships(id);
  res.json({ id, name, email, memberships });
});

venuesRouter.get("/venues", requireAuth, async (_req, res) => {
  res.json(await listVenuesForUser(res.locals.user.id));
});

venuesRouter.get(
  "/venues/:venueId/members",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    res.json(await listMembers(req.params.venueId));
  },
);
