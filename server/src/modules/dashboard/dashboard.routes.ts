import { perthDateOf, weekOf, weekSchema } from "@velvet-cakes/shared";
import { Router, type Request } from "express";
import { requireAuth, requireRoleAnywhere } from "../../middleware/auth.js";
import { getDashboard, toCsv } from "./dashboard.service.js";

export const dashboardRouter = Router();

// ?week=YYYY-MM-DD (a Monday), or this week if it's missing or invalid
function chosenWeek(req: Request) {
  const week = weekSchema.safeParse(req.query.week);
  return week.success ? week.data : weekOf(perthDateOf(new Date()));
}

// Managers see their venues, admins see every venue. Staff don't have a dashboard.
dashboardRouter.get("/dashboard", requireAuth, requireRoleAnywhere("MANAGER"), async (req, res) => {
  res.json(await getDashboard(res.locals.user.id, chosenWeek(req)));
});

dashboardRouter.get(
  "/dashboard/export.csv",
  requireAuth,
  requireRoleAnywhere("MANAGER"),
  async (req, res) => {
    const week = chosenWeek(req);
    const dashboard = await getDashboard(res.locals.user.id, week);

    res.attachment(`velvet-cakes-labour-${week}.csv`);
    res.type("text/csv");
    res.send(toCsv(dashboard));
  },
);
