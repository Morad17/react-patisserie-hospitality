import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

const WEEK = "2027-03-01"; // a Monday
let subiacoId: string;
let belmontId: string;
let baristaId: string;
let priyaId: string;

const shift = (overrides = {}) => ({
  userId: baristaId,
  role: "BARISTA",
  startsAt: "2027-03-01T07:00:00+08:00",
  endsAt: "2027-03-01T15:00:00+08:00",
  ...overrides,
});

beforeAll(async () => {
  subiacoId = await venueId("Subiaco");
  belmontId = await venueId("Belmont");
  baristaId = await userId("barista@example.com");
  priyaId = await userId("priya@example.com");
});

afterAll(async () => {
  await prisma.shift.deleteMany({
    where: { startsAt: { gte: new Date("2027-01-01") } },
  });
  await prisma.notification.deleteMany({ where: { link: "/my-shifts" } });
});

describe("roster permissions", () => {
  it("returns 401 when logged out", async () => {
    await request(app)
      .get(`/api/venues/${subiacoId}/roster?week=${WEEK}`)
      .expect(401);
  });

  it("blocks staff from the venue roster", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .get(`/api/venues/${subiacoId}/roster?week=${WEEK}`)
      .expect(403);
  });

  it("blocks a manager from another venue's roster", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .get(`/api/venues/${belmontId}/roster?week=${WEEK}`)
      .expect(403);
  });

  it("blocks staff from adding shifts", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(shift())
      .expect(403);
  });
});

describe("managing shifts", () => {
  it("rejects a week that doesn't start on Monday", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .get(`/api/venues/${subiacoId}/roster?week=2027-03-02`)
      .expect(400);
  });

  it("rejects a shift that ends before it starts", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(shift({ endsAt: "2027-03-01T06:00:00+08:00" }))
      .expect(400);
    expect(response.body.fields.endsAt).toBeDefined();
  });

  it("rejects a role the person isn't trained for", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(shift({ userId: priyaId, role: "BARISTA" }))
      .expect(400);
  });

  it("rejects staff from another venue", async () => {
    const manager = await loginAs("manager@example.com");
    const ethanId = await userId("ethan@example.com");
    await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(shift({ userId: ethanId }))
      .expect(400);
  });

  it("creates, lists, moves and deletes a shift", async () => {
    const manager = await loginAs("manager@example.com");

    const created = await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(shift())
      .expect(201);
    expect(created.body).toMatchObject({ role: "BARISTA", publishedAt: null });
    expect(created.body.user.name).toBe("Demo Barista");

    const roster = await manager
      .get(`/api/venues/${subiacoId}/roster?week=${WEEK}`)
      .expect(200);
    expect(roster.body.map((s: { id: string }) => s.id)).toContain(
      created.body.id,
    );

    const moved = await manager
      .put(`/api/venues/${subiacoId}/shifts/${created.body.id}`)
      .send(
        shift({
          startsAt: "2027-03-02T07:00:00+08:00",
          endsAt: "2027-03-02T15:00:00+08:00",
        }),
      )
      .expect(200);
    expect(new Date(moved.body.startsAt).toISOString()).toBe(
      "2027-03-01T23:00:00.000Z",
    );

    await manager
      .delete(`/api/venues/${subiacoId}/shifts/${created.body.id}`)
      .expect(204);
    await manager
      .delete(`/api/venues/${subiacoId}/shifts/${created.body.id}`)
      .expect(404);
  });

  it("doesn't show next week's shifts in this week", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(
        shift({
          startsAt: "2027-03-08T07:00:00+08:00",
          endsAt: "2027-03-08T15:00:00+08:00",
        }),
      )
      .expect(201);

    const roster = await manager
      .get(`/api/venues/${subiacoId}/roster?week=${WEEK}`)
      .expect(200);
    expect(roster.body).toHaveLength(0);
  });

  it("won't change another venue's shift through this venue's URL", async () => {
    const belmontShift = await prisma.shift.create({
      data: {
        venueId: belmontId,
        userId: await userId("ethan@example.com"),
        role: "BARISTA",
        startsAt: new Date("2027-03-03T07:00:00+08:00"),
        endsAt: new Date("2027-03-03T15:00:00+08:00"),
      },
    });

    const manager = await loginAs("manager@example.com");
    await manager
      .delete(`/api/venues/${subiacoId}/shifts/${belmontShift.id}`)
      .expect(404);
  });

  it("says whether each person is food safety trained", async () => {
    const manager = await loginAs("manager@example.com");
    const thursday = {
      startsAt: "2027-03-04T07:00:00+08:00",
      endsAt: "2027-03-04T15:00:00+08:00",
    };

    await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(shift(thursday))
      .expect(201);
    await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(shift({ ...thursday, userId: priyaId, role: "PASTRY_CHEF" }))
      .expect(201);

    const roster = await manager
      .get(`/api/venues/${subiacoId}/roster?week=${WEEK}`)
      .expect(200);
    const trainedFor = (id: string) =>
      roster.body.find((s: { user: { id: string } }) => s.user.id === id).user
        .foodSafetyTrained;

    expect(trainedFor(baristaId)).toBe(true); // seeded with a valid Food Handler certificate
    expect(trainedFor(priyaId)).toBe(false); // seeded with no certificates
  });
});

describe("copying and publishing", () => {
  const FROM = "2027-04-05"; // a Monday
  const TO = "2027-04-12"; // the Monday after

  it("blocks staff from publishing", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .post(`/api/venues/${subiacoId}/roster/publish`)
      .send({ week: TO })
      .expect(403);
  });

  it("copies last week into an empty week as drafts", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(
        shift({
          startsAt: "2027-04-05T07:00:00+08:00",
          endsAt: "2027-04-05T15:00:00+08:00",
        }),
      )
      .expect(201);
    await manager
      .post(`/api/venues/${subiacoId}/shifts`)
      .send(
        shift({
          userId: priyaId,
          role: "PASTRY_CHEF",
          startsAt: "2027-04-06T06:00:00+08:00",
          endsAt: "2027-04-06T12:00:00+08:00",
        }),
      )
      .expect(201);

    const copy = await manager
      .post(`/api/venues/${subiacoId}/roster/copy-previous`)
      .send({ week: TO })
      .expect(200);
    expect(copy.body).toEqual({ copied: 2, skipped: 0 });

    const roster = await manager
      .get(`/api/venues/${subiacoId}/roster?week=${TO}`)
      .expect(200);
    expect(roster.body).toHaveLength(2);
    expect(new Date(roster.body[0].startsAt).toISOString()).toBe(
      "2027-04-11T23:00:00.000Z",
    ); // Mon 12 Apr, 7am Perth
    expect(
      roster.body.every(
        (s: { publishedAt: string | null }) => s.publishedAt === null,
      ),
    ).toBe(true);
  });

  it("won't copy into a week that already has shifts", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .post(`/api/venues/${subiacoId}/roster/copy-previous`)
      .send({ week: TO })
      .expect(409);
  });

  it("publishes drafts and notifies the staff on them", async () => {
    const manager = await loginAs("manager@example.com");
    const publish = await manager
      .post(`/api/venues/${subiacoId}/roster/publish`)
      .send({ week: TO })
      .expect(200);
    expect(publish.body).toEqual({ published: 2 });

    const roster = await manager
      .get(`/api/venues/${subiacoId}/roster?week=${TO}`)
      .expect(200);
    expect(
      roster.body.every(
        (s: { publishedAt: string | null }) => s.publishedAt !== null,
      ),
    ).toBe(true);

    const notification = await prisma.notification.findFirst({
      where: { userId: baristaId, link: "/my-shifts" },
    });
    expect(notification?.message).toContain("12 April");
  });

  it("has nothing to publish the second time", async () => {
    const manager = await loginAs("manager@example.com");
    const publish = await manager
      .post(`/api/venues/${subiacoId}/roster/publish`)
      .send({ week: TO })
      .expect(200);
    expect(publish.body).toEqual({ published: 0 });
  });

  it("turns a published shift back into a draft when it's edited", async () => {
    const manager = await loginAs("manager@example.com");
    const roster = await manager
      .get(`/api/venues/${subiacoId}/roster?week=${TO}`)
      .expect(200);
    const published = roster.body.find(
      (s: { user: { id: string } }) => s.user.id === baristaId,
    );

    const edited = await manager
      .put(`/api/venues/${subiacoId}/shifts/${published.id}`)
      .send(
        shift({
          startsAt: "2027-04-12T08:00:00+08:00",
          endsAt: "2027-04-12T16:00:00+08:00",
        }),
      )
      .expect(200);
    expect(edited.body.publishedAt).toBeNull();
  });
});
