import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { loginAs, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";

let subiaco: string;
let belmont: string;

beforeAll(async () => {
  subiaco = await venueId("Subiaco");
  belmont = await venueId("Belmont");
});

describe("when logged out", () => {
  it.each(["/api/me", "/api/venues", "/api/venues/any-id/members"])(
    "GET %s returns 401",
    async (path) => {
      await request(app).get(path).expect(401);
    },
  );
});

describe("admin", () => {
  it("sees every venue", async () => {
    const admin = await loginAs("admin@example.com");
    const response = await admin.get("/api/venues").expect(200);
    expect(response.body).toHaveLength(4);
  });

  it("can see members at any venue", async () => {
    const admin = await loginAs("admin@example.com");
    await admin.get(`/api/venues/${subiaco}/members`).expect(200);
    await admin.get(`/api/venues/${belmont}/members`).expect(200);
  });
});

describe("Subiaco manager", () => {
  it("only sees Subiaco", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager.get("/api/venues").expect(200);
    expect(
      response.body.map((venue: { suburb: string }) => venue.suburb),
    ).toEqual(["Subiaco"]);
  });

  it("can see Subiaco members", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .get(`/api/venues/${subiaco}/members`)
      .expect(200);
    expect(response.body).toHaveLength(4);
  });

  it("gets 403 for another venue's members", async () => {
    const manager = await loginAs("manager@example.com");
    await manager.get(`/api/venues/${belmont}/members`).expect(403);
  });
});

describe("barista", () => {
  it("gets 403 for members, even at their own venue", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.get(`/api/venues/${subiaco}/members`).expect(403);
    await barista.get(`/api/venues/${belmont}/members`).expect(403);
  });

  it("sees only their own memberships in /api/me", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista.get("/api/me").expect(200);
    expect(response.body.email).toBe("barista@example.com");
    expect(response.body.memberships).toEqual([
      { role: "STAFF", venue: { id: subiaco, name: "Velvet & Cakes Subiaco" } },
    ]);
  });
});
