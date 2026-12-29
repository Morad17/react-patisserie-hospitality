import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

let shiftId: string;
let baristaId: string;
let managerId: string;
let priyaId: string;
let subiacoId: string;
let requestId: string;

beforeAll(async () => {
  baristaId = await userId("barista@example.com");
  managerId = await userId("manager@example.com"); // also trained as a barista
  priyaId = await userId("priya@example.com"); // pastry chef only
  subiacoId = await venueId("Subiaco");

  const shift = await prisma.shift.create({
    data: {
      venueId: subiacoId,
      userId: baristaId,
      role: "BARISTA",
      startsAt: new Date("2027-07-05T07:00:00+08:00"),
      endsAt: new Date("2027-07-05T15:00:00+08:00"),
      publishedAt: new Date(),
    },
  });
  shiftId = shift.id;
});

afterAll(async () => {
  await prisma.shift.deleteMany({ where: { id: shiftId } }); // also deletes its swap requests
  await prisma.notification.deleteMany({ where: { message: { contains: "swap" } } });
});

describe("shift swaps", () => {
  it("returns 401 when logged out", async () => {
    await request(app).post("/api/me/swap-requests").send({}).expect(401);
  });

  it("only offers colleagues trained for the role", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista.get(`/api/me/shifts/${shiftId}/swap-candidates`).expect(200);
    expect(response.body).toEqual([{ id: managerId, name: "Demo Manager" }]);
  });

  it("rejects a colleague who isn't trained for the role", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.post("/api/me/swap-requests").send({ shiftId, targetUserId: priyaId }).expect(400);
  });

  it("won't let someone ask to swap another person's shift", async () => {
    const priya = await loginAs("priya@example.com");
    await priya.post("/api/me/swap-requests").send({ shiftId, targetUserId: managerId }).expect(404);
  });

  it("creates a request and notifies the managers", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista
      .post("/api/me/swap-requests")
      .send({ shiftId, targetUserId: managerId, note: "Dentist appointment" })
      .expect(201);
    requestId = response.body.id;

    const notification = await prisma.notification.findFirst({
      where: { userId: managerId, message: { contains: "Demo Barista wants to swap" } },
    });
    expect(notification).not.toBeNull();
  });

  it("only allows one waiting request per shift", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.post("/api/me/swap-requests").send({ shiftId, targetUserId: managerId }).expect(409);
  });

  it("blocks staff from the venue's swap requests", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.get(`/api/venues/${subiacoId}/swap-requests`).expect(403);
  });

  it("blocks a manager from another venue", async () => {
    const tom = await loginAs("tom@example.com");
    await tom
      .post(`/api/venues/${subiacoId}/swap-requests/${requestId}/decision`)
      .send({ approve: true })
      .expect(403);
  });

  it("moves the shift when a manager approves", async () => {
    const manager = await loginAs("manager@example.com");

    const list = await manager.get(`/api/venues/${subiacoId}/swap-requests`).expect(200);
    expect(list.body.map((r: { id: string }) => r.id)).toContain(requestId);

    const decision = await manager
      .post(`/api/venues/${subiacoId}/swap-requests/${requestId}/decision`)
      .send({ approve: true })
      .expect(200);
    expect(decision.body.status).toBe("APPROVED");

    const shift = await prisma.shift.findUniqueOrThrow({ where: { id: shiftId } });
    expect(shift.userId).toBe(managerId);
  });

  it("can't decide the same request twice", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .post(`/api/venues/${subiacoId}/swap-requests/${requestId}/decision`)
      .send({ approve: false })
      .expect(404);
  });
});
