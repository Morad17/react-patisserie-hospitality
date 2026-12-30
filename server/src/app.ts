import { toNodeHandler } from "better-auth/node";
import express from "express";
import path from "node:path";
import { auth } from "./auth.js";
import { venuesRouter } from "./modules/venues/venues.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { staffRouter } from "./modules/staff/staff.routes.js";
import { invitesRouter } from "./modules/invites/invites.routes.js";
import { onboardingRouter } from "./modules/onboarding/onboarding.routes.js";
import { rosterRouter } from "./modules/roster/roster.routes.js";
import { availabilityRouter } from "./modules/availability/availability.routes.js";
import { holidaysRouter } from "./modules/holidays/holidays.routes.js";
import { swapsRouter } from "./modules/swaps/swaps.routes.js";
import { certificatesRouter } from "./modules/certificates/certificates.routes.js";
import { checksRouter } from "./modules/checks/checks.routes.js";
import { allergensRouter } from "./modules/allergens/allergens.routes.js";
import { recruitmentRouter } from "./modules/recruitment/recruitment.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";

const clientDist = path.resolve(import.meta.dirname, "../../client/dist");

export const app = express();

app.all("/api/auth/{*splat}", toNodeHandler(auth));

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api", venuesRouter);
app.use("/api", staffRouter);
app.use("/api", notificationsRouter);
app.use("/api", invitesRouter);
app.use("/api", onboardingRouter);
app.use("/api", rosterRouter);
app.use("/api", availabilityRouter);
app.use("/api", holidaysRouter);
app.use("/api", swapsRouter);
app.use("/api", certificatesRouter);
app.use("/api", checksRouter);
app.use("/api", allergensRouter);
app.use("/api", recruitmentRouter);
app.use("/api", dashboardRouter);

//Check for client errors
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use(express.static(clientDist));

app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});
