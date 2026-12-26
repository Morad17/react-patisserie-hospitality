import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

const DAY = "2027-05-04"; // a Tuesday, safely in the future
let baristaId: string;

beforeAll(async () => {
  baristaId = await userId("barista@example.com");
});

afterAll(async () => {
  await prisma.unavailability.deleteMany({
    where: { date: { gte: "2027-01-01" } },
  });
  await prisma.shift.deleteMany({
    where: {
      startsAt: { gte: new Date("2027-05-03") },
      venue: { suburb: "Subiaco" },
    },
  });
});

describe("unavailability", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get("/api/me/unavailability").expect(401);
  });

  it("lets staff add a day and see it", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .post("/api/me/unavailability")
      .send({ date: DAY, reason: "Uni exam" })
      .expect(201);

    const list = await barista.get("/api/me/unavailability").expect(200);
    expect(list.body).toEqual([
      expect.objectContaining({ date: DAY, reason: "Uni exam" }),
    ]);
  });

  it("rejects a day in the past", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .post("/api/me/unavailability")
      .send({ date: "2020-01-01" })
      .expect(400);
  });

  it("won't let someone delete another person's day", async () => {
    const entry = await prisma.unavailability.findFirstOrThrow({
      where: { userId: baristaId, date: DAY },
    });
    const priya = await loginAs("priya@example.com");
    await priya.delete(`/api/me/unavailability/${entry.id}`).expect(404);
  });

  it("marks a shift on that day as unavailable in the roster", async () => {
    await prisma.shift.create({
      data: {
        venueId: await venueId("Subiaco"),
        userId: baristaId,
        role: "BARISTA",
        startsAt: new Date(`${DAY}T07:00:00+08:00`),
        endsAt: new Date(`${DAY}T15:00:00+08:00`),
      },
    });

    const manager = await loginAs("manager@example.com");
    const roster = await manager
      .get(`/api/venues/${await venueId("Subiaco")}/roster?week=2027-05-03`)
      .expect(200);

    expect(roster.body[0].unavailable).toBe(true);
  });
});
