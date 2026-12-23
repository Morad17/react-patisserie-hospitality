import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";

let priyaId: string;
let ethanId: string;

beforeAll(async () => {
  priyaId = await userId("priya@example.com");
  ethanId = await userId("ethan@example.com");
});

describe("onboarding checklist", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get(`/api/staff/${priyaId}/onboarding`).expect(401);
  });

  it("lets staff see their own checklist, in order", async () => {
    const priya = await loginAs("priya@example.com");
    const response = await priya
      .get(`/api/staff/${priyaId}/onboarding`)
      .expect(200);

    expect(response.body).toHaveLength(7);
    expect(response.body[0]).toMatchObject({
      key: "TAX_FILE_DECLARATION",
      done: true,
    });
    expect(
      response.body.filter((item: { done: boolean }) => item.done),
    ).toHaveLength(3);
  });

  it("blocks staff from seeing someone else's checklist", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.get(`/api/staff/${priyaId}/onboarding`).expect(403);
  });

  it("blocks staff from ticking off their own items", async () => {
    const priya = await loginAs("priya@example.com");
    await priya
      .put(`/api/staff/${priyaId}/onboarding/TRIAL_SHIFT`)
      .send({ done: true })
      .expect(403);
  });

  it("lets a manager tick an item and records who did it", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .put(`/api/staff/${priyaId}/onboarding/TRIAL_SHIFT`)
      .send({ done: true })
      .expect(200);

    const trialShift = response.body.find(
      (item: { key: string }) => item.key === "TRIAL_SHIFT",
    );
    expect(trialShift).toMatchObject({
      done: true,
      completedBy: "Demo Manager",
    });
  });

  it("lets a manager untick an item", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .put(`/api/staff/${priyaId}/onboarding/TRIAL_SHIFT`)
      .send({ done: false })
      .expect(200);

    const trialShift = response.body.find(
      (item: { key: string }) => item.key === "TRIAL_SHIFT",
    );
    expect(trialShift).toMatchObject({ done: false, completedBy: null });
  });

  it("blocks a manager from another venue's staff", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .put(`/api/staff/${ethanId}/onboarding/TRIAL_SHIFT`)
      .send({ done: true })
      .expect(403);
  });

  it("returns 404 for an item that isn't on the list", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .put(`/api/staff/${priyaId}/onboarding/MADE_UP`)
      .send({ done: true })
      .expect(404);
  });

  it("rejects a body without done", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .put(`/api/staff/${priyaId}/onboarding/TRIAL_SHIFT`)
      .send({})
      .expect(400);
  });

  it("shows progress in the staff list", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .get(`/api/venues/${await venueId("Subiaco")}/staff`)
      .expect(200);
    const priya = response.body.find(
      (person: { user: { id: string } }) => person.user.id === priyaId,
    );
    expect(priya.onboardingDone).toBe(3);
  });
});
