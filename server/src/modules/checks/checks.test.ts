import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

let subiacoId: string;

beforeAll(async () => {
  subiacoId = await venueId("Subiaco");
});

afterAll(async () => {
  await prisma.checklistTick.deleteMany({ where: { venueId: subiacoId } });
  await prisma.temperatureLog.deleteMany({ where: { venueId: subiacoId } });
  await prisma.notification.deleteMany({ where: { message: { contains: "out of range" } } });
});

type Checklist = { kind: string; items: { key: string; done: boolean; completedBy: string | null }[] };

describe("daily checks", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get(`/api/venues/${subiacoId}/checks`).expect(401);
  });

  it("blocks staff from another venue", async () => {
    const ethan = await loginAs("ethan@example.com"); // works at Belmont
    await ethan.get(`/api/venues/${subiacoId}/checks`).expect(403);
  });

  it("lets staff tick off an item, and records who did it", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista
      .put(`/api/venues/${subiacoId}/checks/OPENING/HANDWASH_STOCKED`)
      .send({ done: true })
      .expect(200);

    const opening = response.body.checklists.find((list: Checklist) => list.kind === "OPENING");
    expect(opening.items[0]).toMatchObject({
      key: "HANDWASH_STOCKED",
      done: true,
      completedBy: "Demo Barista",
    });
  });

  it("returns 404 for an item that isn't on the checklist", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .put(`/api/venues/${subiacoId}/checks/OPENING/MADE_UP`)
      .send({ done: true })
      .expect(404);
  });

  it("logs a temperature that's in range", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista
      .post(`/api/venues/${subiacoId}/temperatures`)
      .send({ unit: "DISPLAY_CABINET", reading: 3.5 })
      .expect(201);

    expect(response.body.temperatures[0]).toMatchObject({
      unit: "DISPLAY_CABINET",
      reading: 3.5,
      inRange: true,
      recordedBy: "Demo Barista",
    });
  });

  it("flags an out-of-range reading and tells the managers", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista
      .post(`/api/venues/${subiacoId}/temperatures`)
      .send({ unit: "FREEZER", reading: -8, note: "Door left open" })
      .expect(201);

    expect(response.body.temperatures[0]).toMatchObject({ unit: "FREEZER", inRange: false });

    const notification = await prisma.notification.findFirst({
      where: { userId: await userId("manager@example.com"), message: { contains: "out of range" } },
    });
    expect(notification?.message).toContain("Freezer");
  });

  it("rejects a reading that isn't a number", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .post(`/api/venues/${subiacoId}/temperatures`)
      .send({ unit: "COOLROOM", reading: "cold" })
      .expect(400);
  });
});
