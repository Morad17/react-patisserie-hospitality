import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

const WEEK = "2027-08-02"; // a Monday, well away from the seeded history
let shiftId: string;

type VenueRow = {
  venue: { name: string };
  weeks: { week: string; hours: number; wageCost: number; sales: number; labourPercent: number }[];
  compliance: { noFoodSafety: number };
};

beforeAll(async () => {
  // One 8-hour barista shift: 8 x $29 = $232
  const shift = await prisma.shift.create({
    data: {
      venueId: await venueId("Subiaco"),
      userId: await userId("barista@example.com"),
      role: "BARISTA",
      startsAt: new Date(`${WEEK}T07:00:00+08:00`),
      endsAt: new Date(`${WEEK}T15:00:00+08:00`),
    },
  });
  shiftId = shift.id;
});

afterAll(async () => {
  await prisma.shift.deleteMany({ where: { id: shiftId } });
});

describe("dashboard", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get("/api/dashboard").expect(401);
  });

  it("blocks staff", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.get("/api/dashboard").expect(403);
  });

  it("shows a manager only their own venue", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager.get(`/api/dashboard?week=${WEEK}`).expect(200);

    expect(response.body.venues.map((row: VenueRow) => row.venue.name)).toEqual(["Velvet & Cakes Subiaco"]);
  });

  it("shows an admin every venue", async () => {
    const admin = await loginAs("admin@example.com");
    const response = await admin.get(`/api/dashboard?week=${WEEK}`).expect(200);
    expect(response.body.venues).toHaveLength(4);
  });

  it("adds up hours, wage cost and labour % for the week", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager.get(`/api/dashboard?week=${WEEK}`).expect(200);
    const subiaco: VenueRow = response.body.venues[0];

    expect(subiaco.weeks).toHaveLength(8);
    const thisWeek = subiaco.weeks.at(-1)!;
    expect(thisWeek).toMatchObject({ week: WEEK, hours: 8, wageCost: 232 });
    expect(thisWeek.labourPercent).toBeCloseTo((232 / thisWeek.sales) * 100, 1);
  });

  it("counts staff without a valid food safety certificate", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager.get(`/api/dashboard?week=${WEEK}`).expect(200);
    expect(response.body.venues[0].compliance.noFoodSafety).toBeGreaterThanOrEqual(1); // Priya
  });

  it("exports a CSV with one row per venue per week", async () => {
    const admin = await loginAs("admin@example.com");
    const response = await admin.get(`/api/dashboard/export.csv?week=${WEEK}`).expect(200);

    expect(response.headers["content-type"]).toContain("text/csv");
    expect(response.headers["content-disposition"]).toContain(`velvet-cakes-labour-${WEEK}.csv`);

    const lines = response.text.split("\r\n");
    expect(lines[0]).toBe("Venue,Week starting,Rostered hours,Estimated wage cost ($),Mock sales ($),Labour %");
    expect(lines).toHaveLength(1 + 4 * 8);
  });
});
