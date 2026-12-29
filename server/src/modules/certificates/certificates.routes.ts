import { certificateSchema, certificateTypeSchema } from "@velvet-cakes/shared";
import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { canManageStaff, canViewProfile, findProfile } from "../staff/staff.service.js";
import {
  listCertificates,
  removeCertificate,
  saveCertificate,
  venueCertificates,
} from "./certificates.service.js";

export const certificatesRouter = Router();

// Staff can see their own certificates; managers can see their staff's
certificatesRouter.get("/staff/:userId/certificates", requireAuth, async (req, res) => {
  const profile = await findProfile(req.params.userId);

  if (!profile) {
    res.status(404).json({ error: "Staff member not found" });
    return;
  }

  if (!(await canViewProfile(res.locals.user.id, profile.user.id, profile.homeVenue.id))) {
    res.status(403).json({ error: "You don't have access to this" });
    return;
  }

  res.json(await listCertificates(profile.id));
});

// Only managers add, renew or remove certificates, after seeing the real document
certificatesRouter.put(
  "/staff/:userId/certificates/:type",
  requireAuth,
  validate(certificateSchema),
  async (req, res) => {
    const type = certificateTypeSchema.safeParse(req.params.type);
    const profile = await findProfile(req.params.userId);

    if (!type.success || !profile) {
      res.status(404).json({ error: "Certificate type not found" });
      return;
    }

    if (!(await canManageStaff(res.locals.user.id, profile.homeVenue.id))) {
      res.status(403).json({ error: "You don't have access to this" });
      return;
    }

    res.json(await saveCertificate(profile.id, type.data, req.body));
  },
);

certificatesRouter.delete("/staff/:userId/certificates/:type", requireAuth, async (req, res) => {
  const type = certificateTypeSchema.safeParse(req.params.type);
  const profile = await findProfile(req.params.userId);

  if (!type.success || !profile) {
    res.status(404).json({ error: "Certificate type not found" });
    return;
  }

  if (!(await canManageStaff(res.locals.user.id, profile.homeVenue.id))) {
    res.status(403).json({ error: "You don't have access to this" });
    return;
  }

  res.json(await removeCertificate(profile.id, type.data));
});

// The whole venue at a glance, for managers
certificatesRouter.get(
  "/venues/:venueId/compliance/certificates",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    res.json(await venueCertificates(req.params.venueId));
  },
);
