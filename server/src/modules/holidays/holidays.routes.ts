import { weekSchema } from "@velvet-cakes/shared";
import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { holidaysInWeek } from "./holidays.service.js";

export const holidaysRouter = Router();

holidaysRouter.get("/public-holidays", requireAuth, async (req, res) => {
  const week = weekSchema.safeParse(req.query.week);

  if (!week.success) {
    res.status(400).json({ error: "Choose a week starting on a Monday, e.g. ?week=2027-06-07" });
    return;
  }

  res.json(await holidaysInWeek(week.data));
});
