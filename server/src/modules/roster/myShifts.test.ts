import { perthDateOf } from "@velvet-cakes/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const createdIds: string[] = [];

// A 7am-3pm Perth shift, `daysFromToday` days from now
function shiftOn(daysFromToday: number) {
  const date = perthDateOf(new Date(Date.now() + daysFromToday * DAY_MS));
  return {
    startsAt: new Date(`${date}T07:00:00+08:00`),
    endsAt: new Date(`${date}T15:00:00+08:00`),
  };
}

let baristaId: string;

beforeAll(async () => {
  baristaId = await userId("barista@example.com");
  const priyaId = await userId("priya@example.com");
  const subiacoId = await venueId("Subiaco");
  const published = new Date();

  const shifts = [
    {
      userId: baristaId,
      role: "BARISTA",
      ...shiftOn(1),
      publishedAt: published,
    }, // should show
    { userId: baristaId, role: "BARISTA", ...shiftOn(2), publishedAt: null }, // draft: hidden
    {
      userId: baristaId,
      role: "BARISTA",
      ...shiftOn(-2),
      publishedAt: published,
    }, // past: hidden
    {
      userId: priyaId,
      role: "PASTRY_CHEF",
      ...shiftOn(1),
      publishedAt: published,
    }, // someone else's
  ] as const;

  for (const data of shifts) {
    const shift = await prisma.shift.create({
      data: { ...data, venueId: subiacoId },
    });
    createdIds.push(shift.id);
  }
});

afterAll(async () => {
  await prisma.shift.deleteMany({ where: { id: { in: createdIds } } });
});

describe("my shifts", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get("/api/me/shifts").expect(401);
  });

  it("only shows my own upcoming published shifts", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista.get("/api/me/shifts").expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({
      id: createdIds[0],
      role: "BARISTA",
      venue: { name: "Velvet & Cakes Subiaco" },
    });
  });
});
