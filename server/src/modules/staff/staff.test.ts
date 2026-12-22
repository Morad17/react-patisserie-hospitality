import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

let subiaco: string;
let belmont: string;
let baristaId: string;
let ethanId: string;

beforeAll(async () => {
  subiaco = await venueId("Subiaco");
  belmont = await venueId("Belmont");
  baristaId = await userId("barista@example.com");
  ethanId = await userId("ethan@example.com");
});

describe("staff list", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get(`/api/venues/${subiaco}/staff`).expect(401);
  });

  it("lets a manager see their own venue's staff", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .get(`/api/venues/${subiaco}/staff`)
      .expect(200);
    const names = response.body.map(
      (staff: { user: { name: string } }) => staff.user.name,
    );
    expect(names).toEqual(["Demo Barista", "Demo Manager", "Priya Shah"]);
  });

  it("blocks a manager from another venue's staff", async () => {
    const manager = await loginAs("manager@example.com");
    await manager.get(`/api/venues/${belmont}/staff`).expect(403);
  });

  it("blocks staff from the staff list", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.get(`/api/venues/${subiaco}/staff`).expect(403);
  });
});

describe("one staff profile", () => {
  it("lets staff see their own profile", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista.get(`/api/staff/${baristaId}`).expect(200);
    expect(response.body.phone).toBe("0491 570 102");
  });

  it("blocks staff from someone else's profile", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.get(`/api/staff/${ethanId}`).expect(403);
  });

  it("lets a manager see a profile at their venue but not elsewhere", async () => {
    const manager = await loginAs("manager@example.com");
    await manager.get(`/api/staff/${baristaId}`).expect(200);
    await manager.get(`/api/staff/${ethanId}`).expect(403);
  });

  it("lets an admin see any profile", async () => {
    const admin = await loginAs("admin@example.com");
    await admin.get(`/api/staff/${ethanId}`).expect(200);
  });

  it("returns 404 for someone with no profile", async () => {
    const admin = await loginAs("admin@example.com");
    await admin
      .get(`/api/staff/${await userId("admin@example.com")}`)
      .expect(404);
  });
});

describe("editing your own contact details", () => {
  const newDetails = {
    phone: "0491 570 199",
    emergencyContactName: "New Contact",
    emergencyContactPhone: "0491 570 299",
  };

  it("returns 401 when logged out", async () => {
    await request(app)
      .patch("/api/me/contact-details")
      .send(newDetails)
      .expect(401);
  });

  it("rejects invalid details with 400 and says which fields are wrong", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista
      .patch("/api/me/contact-details")
      .send({
        phone: "abc",
        emergencyContactName: "",
        emergencyContactPhone: "0491 570 299",
      })
      .expect(400);
    expect(Object.keys(response.body.fields).sort()).toEqual([
      "emergencyContactName",
      "phone",
    ]);
  });

  it("saves the details and notifies the home venue's manager only", async () => {
    const managerId = await userId("manager@example.com");
    const belmontManagerId = await userId("ava@example.com");
    const before = await prisma.notification.count({
      where: { userId: managerId },
    });

    const barista = await loginAs("barista@example.com");
    const response = await barista
      .patch("/api/me/contact-details")
      .send(newDetails)
      .expect(200);
    expect(response.body.phone).toBe("0491 570 199");

    const notifications = await prisma.notification.findMany({
      where: { userId: managerId },
    });
    expect(notifications).toHaveLength(before + 1);
    expect(notifications.at(-1)?.message).toBe(
      "Demo Barista updated their contact details",
    );
    expect(
      await prisma.notification.count({ where: { userId: belmontManagerId } }),
    ).toBe(0);
  });

  it("ignores fields staff aren't allowed to change", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .patch("/api/me/contact-details")
      .send({
        ...newDetails,
        employmentType: "FULL_TIME",
        homeVenueId: belmont,
      })
      .expect(200);

    const profile = await prisma.staffProfile.findUniqueOrThrow({
      where: { userId: baristaId },
    });
    expect(profile.employmentType).toBe("CASUAL");
    expect(profile.homeVenueId).toBe(subiaco);
  });

  it("returns 404 for someone with no profile", async () => {
    const admin = await loginAs("admin@example.com");
    await admin.patch("/api/me/contact-details").send(newDetails).expect(404);
  });
});
