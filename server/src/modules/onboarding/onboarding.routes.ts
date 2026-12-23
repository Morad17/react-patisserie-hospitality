import {
  onboardingItemKeySchema,
  onboardingUpdateSchema,
} from "@velvet-cakes/shared";
import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  canManageStaff,
  canViewProfile,
  findProfile,
} from "../staff/staff.service.js";
import { getChecklist, setItemDone } from "./onboarding.service.js";

export const onboardingRouter = Router();

onboardingRouter.get(
  "/staff/:userId/onboarding",
  requireAuth,
  async (req, res) => {
    const profile = await findProfile(req.params.userId);

    if (!profile) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }

    if (
      !(await canViewProfile(
        res.locals.user.id,
        profile.user.id,
        profile.homeVenue.id,
      ))
    ) {
      res.status(403).json({ error: "You don't have access to this" });
      return;
    }

    res.json(await getChecklist(profile.id));
  },
);

onboardingRouter.put(
  "/staff/:userId/onboarding/:item",
  requireAuth,
  validate(onboardingUpdateSchema),
  async (req, res) => {
    const item = onboardingItemKeySchema.safeParse(req.params.item);
    const profile = await findProfile(req.params.userId);

    if (!item.success || !profile) {
      res.status(404).json({ error: "Checklist item not found" });
      return;
    }

    if (!(await canManageStaff(res.locals.user.id, profile.homeVenue.id))) {
      res.status(403).json({ error: "You don't have access to this" });
      return;
    }

    res.json(
      await setItemDone(
        profile.id,
        item.data,
        req.body.done,
        res.locals.user.id,
      ),
    );
  },
);
