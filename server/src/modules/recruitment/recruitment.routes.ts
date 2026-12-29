import {
  CV_MAX_BYTES,
  applicationSchema,
  cvMimeTypes,
  openingSchema,
  openingStatusSchema,
  stageUpdateSchema,
} from "@velvet-cakes/shared";
import { Router, type RequestHandler } from "express";
import multer from "multer";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  createApplication,
  createOpening,
  findCv,
  findOpenJob,
  listOpenJobs,
  moveApplication,
  setOpeningOpen,
  venueApplications,
  venueOpenings,
} from "./recruitment.service.js";

export const recruitmentRouter = Router();

// Keeps the uploaded file in memory (not on disk), so it can go straight into the database
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: CV_MAX_BYTES, files: 1 },
  fileFilter: (_req, file, accept) => accept(null, cvMimeTypes.includes(file.mimetype)),
});

const CV_ERROR = "Attach your CV as a PDF or Word document, up to 5 MB";

// Wraps multer so a file that's too big gets the same 400 shape as other form errors
const uploadCv: RequestHandler = (req, res, next) => {
  upload.single("cv")(req, res, (error) => {
    if (error) {
      res.status(400).json({ error: CV_ERROR, fields: { cv: [CV_ERROR] } });
      return;
    }
    next();
  });
};

// ---------- Public: no login ----------

recruitmentRouter.get("/jobs", async (_req, res) => {
  res.json(await listOpenJobs());
});

recruitmentRouter.get("/jobs/:openingId", async (req, res) => {
  const job = await findOpenJob(req.params.openingId);

  if (!job) {
    res.status(404).json({ error: "This job is no longer open" });
    return;
  }

  res.json(job);
});

recruitmentRouter.post(
  "/jobs/:openingId/apply",
  uploadCv,
  validate(applicationSchema),
  async (req, res) => {
    // A bot filled in the hidden field: pretend it worked, but save nothing
    if (req.body.website) {
      res.status(201).json({ ok: true });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: CV_ERROR, fields: { cv: [CV_ERROR] } });
      return;
    }

    if (!(await findOpenJob(req.params.openingId))) {
      res.status(404).json({ error: "This job is no longer open" });
      return;
    }

    await createApplication(req.params.openingId, req.body, req.file);
    res.status(201).json({ ok: true });
  },
);

// ---------- Managers ----------

recruitmentRouter.get(
  "/venues/:venueId/openings",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    res.json(await venueOpenings(req.params.venueId));
  },
);

recruitmentRouter.post(
  "/venues/:venueId/openings",
  requireAuth,
  requireRole("MANAGER"),
  validate(openingSchema),
  async (req, res) => {
    res.status(201).json(await createOpening(req.params.venueId, req.body));
  },
);

recruitmentRouter.patch(
  "/venues/:venueId/openings/:id",
  requireAuth,
  requireRole("MANAGER"),
  validate(openingStatusSchema),
  async (req, res) => {
    if (!(await setOpeningOpen(req.params.venueId, req.params.id, req.body.isOpen))) {
      res.status(404).json({ error: "Opening not found" });
      return;
    }

    res.status(204).end();
  },
);

recruitmentRouter.get(
  "/venues/:venueId/applications",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    res.json(await venueApplications(req.params.venueId));
  },
);

recruitmentRouter.get(
  "/venues/:venueId/applications/:id/cv",
  requireAuth,
  requireRole("MANAGER"),
  async (req, res) => {
    const cv = await findCv(req.params.venueId, req.params.id);

    if (!cv?.cvData) {
      res.status(404).json({ error: "CV not found" });
      return;
    }

    // "attachment" makes the browser download it rather than open it inside the app
    res.attachment(cv.cvFileName ?? "cv");
    res.type(cv.cvMimeType ?? "application/octet-stream");
    res.send(Buffer.from(cv.cvData));
  },
);

recruitmentRouter.patch(
  "/venues/:venueId/applications/:id",
  requireAuth,
  requireRole("MANAGER"),
  validate(stageUpdateSchema),
  async (req, res) => {
    const result = await moveApplication(req.params.venueId, req.params.id, req.body.stage);

    if ("error" in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json(result);
  },
);
