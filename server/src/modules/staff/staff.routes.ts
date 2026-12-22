import { contactDetailsSchema } from "@velvet-cakes/shared";
import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  canViewProfile,
  findProfile,
  listStaffAtVenue,
  updateContactDetails,
} from "./staff.service.js";

export const staffRouter = Router();

staffRouter.get(
  "/venues/:venueId/staff",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    res.json(await listStaffAtVenue(req.params.venueId));
  },
);

staffRouter.get("/staff/:userId", requireAuth, async (req, res) => {
  const profile = await findProfile(req.params.userId);

  if (!profile) {
    res.status(404).json({ error: "Staff member not found" });
    return;
  }

  const allowed = await canViewProfile(
    res.locals.user.id,
    profile.user.id,
    profile.homeVenue.id,
  );

  if (!allowed) {
    res.status(403).json({ error: "You don't have access to this" });
    return;
  }

  res.json(profile);
});

staffRouter.patch(
  "/me/contact-details",
  requireAuth,
  validate(contactDetailsSchema),
  async (req, res) => {
    const profile = await findProfile(res.locals.user.id);

    if (!profile) {
      res.status(404).json({ error: "You don't have a staff profile" });
      return;
    }

    res.json(await updateContactDetails(res.locals.user.id, req.body));
  },
);
