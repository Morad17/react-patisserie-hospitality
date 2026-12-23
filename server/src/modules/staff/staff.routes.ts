import {
  contactDetailsSchema,
  newStaffSchema,
  staffDetailsSchema,
} from "@velvet-cakes/shared";
import { Router } from "express";
import { sendInviteEmail } from "../../lib/email.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { createInvite } from "../invites/invites.service.js";
import {
  canManageStaff,
  canViewProfile,
  createStaff,
  findProfile,
  listStaffAtVenue,
  updateContactDetails,
  updateStaffDetails,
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

staffRouter.post(
  "/venues/:venueId/staff",
  requireAuth,
  requireRole("MANAGER"),
  validate(newStaffSchema),
  async (req, res) => {
    const profile = await createStaff(req.params.venueId, req.body);

    if (!profile) {
      res
        .status(409)
        .json({ error: "Someone with this email already has an account" });
      return;
    }

    const inviteLink = await createInvite(profile.user.id);
    const emailSent = await sendInviteEmail({
      to: profile.user.email,
      name: profile.user.name,
      link: inviteLink,
    });

    res.status(201).json({ profile, inviteLink, emailSent });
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
  "/staff/:userId",
  requireAuth,
  validate(staffDetailsSchema),
  async (req, res) => {
    const profile = await findProfile(req.params.userId);

    if (!profile) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }

    if (!(await canManageStaff(res.locals.user.id, profile.homeVenue.id))) {
      res.status(403).json({ error: "You don't have access to this" });
      return;
    }

    res.json(await updateStaffDetails(profile.user.id, req.body));
  },
);

staffRouter.post("/staff/:userId/invite", requireAuth, async (req, res) => {
  const profile = await findProfile(req.params.userId);

  if (!profile) {
    res.status(404).json({ error: "Staff member not found" });
    return;
  }

  if (!(await canManageStaff(res.locals.user.id, profile.homeVenue.id))) {
    res.status(403).json({ error: "You don't have access to this" });
    return;
  }

  if (profile.hasPassword) {
    res.status(409).json({ error: "This person has already set a password" });
    return;
  }

  const inviteLink = await createInvite(profile.user.id);
  const emailSent = await sendInviteEmail({
    to: profile.user.email,
    name: profile.user.name,
    link: inviteLink,
  });

  res.json({ inviteLink, emailSent });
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
