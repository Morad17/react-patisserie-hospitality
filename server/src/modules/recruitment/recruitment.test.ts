import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loginAs, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

const APPLICANT = "test.applicant@example.com";
const fakePdf = Buffer.from("%PDF-1.4 a pretend CV");

let subiacoId: string;
let openingId: string;
let applicationId: string;

// Fills in the application form the way a browser does (multipart form data)
function apply(id: string, overrides: Record<string, string> = {}) {
  const fields = { name: "Test Applicant", email: APPLICANT, phone: "0491 570 399", ...overrides };
  let req = request(app).post(`/api/jobs/${id}/apply`);
  for (const [key, value] of Object.entries(fields)) req = req.field(key, value);
  return req;
}

beforeAll(async () => {
  subiacoId = await venueId("Subiaco");
});

afterAll(async () => {
  await prisma.jobOpening.deleteMany({ where: { description: { startsWith: "Test opening" } } });
  await prisma.user.deleteMany({ where: { email: APPLICANT } });
});

describe("job openings", () => {
  it("lists open jobs publicly, without logging in", async () => {
    const response = await request(app).get("/api/jobs").expect(200);
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body[0].venue.name).toContain("Velvet & Cakes");
  });

  it("blocks staff from posting an opening", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .post(`/api/venues/${subiacoId}/openings`)
      .send({ role: "BARISTA", employmentType: "CASUAL", description: "Test opening for a barista" })
      .expect(403);
  });

  it("lets a manager post an opening", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .post(`/api/venues/${subiacoId}/openings`)
      .send({ role: "BARISTA", employmentType: "CASUAL", description: "Test opening for a barista" })
      .expect(201);
    openingId = response.body.id;
  });
});

describe("applying", () => {
  it("rejects an application without a CV", async () => {
    await apply(openingId).expect(400);
  });

  it("rejects a CV that isn't a PDF or Word document", async () => {
    await apply(openingId)
      .attach("cv", Buffer.from("hello"), { filename: "cv.txt", contentType: "text/plain" })
      .expect(400);
  });

  it("accepts an application with a CV", async () => {
    await apply(openingId)
      .attach("cv", fakePdf, { filename: "my-cv.pdf", contentType: "application/pdf" })
      .expect(201);
  });

  it("quietly ignores bots that fill in the hidden field", async () => {
    await apply(openingId, { website: "http://spam.example", email: "bot@example.com" })
      .attach("cv", fakePdf, { filename: "bot.pdf", contentType: "application/pdf" })
      .expect(201);

    expect(await prisma.application.count({ where: { email: "bot@example.com" } })).toBe(0);
  });
});

describe("the pipeline", () => {
  it("shows managers the application, without the file itself", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager.get(`/api/venues/${subiacoId}/applications`).expect(200);

    const application = response.body.find((a: { email: string }) => a.email === APPLICANT);
    applicationId = application.id;
    expect(application).toMatchObject({ stage: "APPLIED", cvFileName: "my-cv.pdf" });
    expect(application.cvData).toBeUndefined();
  });

  it("lets a manager download the CV", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .get(`/api/venues/${subiacoId}/applications/${applicationId}/cv`)
      .buffer(true)
      .expect(200);

    expect(response.headers["content-type"]).toContain("application/pdf");
    expect(response.headers["content-disposition"]).toContain("my-cv.pdf");
  });

  it("blocks a manager from another venue", async () => {
    const tom = await loginAs("tom@example.com");
    await tom
      .patch(`/api/venues/${subiacoId}/applications/${applicationId}`)
      .send({ stage: "TRIAL_SHIFT" })
      .expect(403);
  });

  it("moves a candidate to the next stage", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .patch(`/api/venues/${subiacoId}/applications/${applicationId}`)
      .send({ stage: "TRIAL_SHIFT" })
      .expect(200);
    expect(response.body.application.stage).toBe("TRIAL_SHIFT");
  });

  it("creates a staff profile when a candidate is hired", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .patch(`/api/venues/${subiacoId}/applications/${applicationId}`)
      .send({ stage: "HIRED" })
      .expect(200);

    expect(response.body.hired.inviteLink).toContain("/invite/");

    const profile = await prisma.staffProfile.findFirstOrThrow({
      where: { user: { email: APPLICANT } },
    });
    expect(profile).toMatchObject({ homeVenueId: subiacoId, jobRoles: ["BARISTA"], employmentType: "CASUAL" });
  });

  it("won't move someone who's already hired", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .patch(`/api/venues/${subiacoId}/applications/${applicationId}`)
      .send({ stage: "OFFER" })
      .expect(409);
  });

  it("stops taking applications once the opening is closed", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .patch(`/api/venues/${subiacoId}/openings/${openingId}`)
      .send({ isOpen: false })
      .expect(204);

    await apply(openingId, { email: "late@example.com" })
      .attach("cv", fakePdf, { filename: "late.pdf", contentType: "application/pdf" })
      .expect(404);
  });
});
