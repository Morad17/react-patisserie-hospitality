import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import {
  DEMO_PASSWORD,
  loginAs,
  userId,
  venueId,
} from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

// These tests add people at Mount Lawley (managed by Mia), so the Subiaco
// numbers checked in the other test files don't change.
let mountLawley: string;
let belmont: string;

const newPerson = {
  name: "Zoe Fraser",
  email: "Zoe@Example.com",
  employmentType: "CASUAL",
  jobRoles: ["BARISTA"],
};

function tokenFrom(link: string) {
  return link.split("/invite/")[1];
}

beforeAll(async () => {
  mountLawley = await venueId("Mount Lawley");
  belmont = await venueId("Belmont");
});

describe("adding staff", () => {
  it("blocks staff from adding people", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .post(`/api/venues/${mountLawley}/staff`)
      .send(newPerson)
      .expect(403);
  });

  it("blocks a manager from adding people to another venue", async () => {
    const mia = await loginAs("mia@example.com");
    await mia.post(`/api/venues/${belmont}/staff`).send(newPerson).expect(403);
  });

  it("rejects missing job roles and a bad email", async () => {
    const mia = await loginAs("mia@example.com");
    const response = await mia
      .post(`/api/venues/${mountLawley}/staff`)
      .send({ ...newPerson, email: "not-an-email", jobRoles: [] })
      .expect(400);
    expect(Object.keys(response.body.fields).sort()).toEqual([
      "email",
      "jobRoles",
    ]);
  });

  it("creates the person as staff at the venue and returns an invite link", async () => {
    const mia = await loginAs("mia@example.com");
    const response = await mia
      .post(`/api/venues/${mountLawley}/staff`)
      .send(newPerson)
      .expect(201);

    expect(response.body.profile.user.email).toBe("zoe@example.com");
    expect(response.body.profile.hasPassword).toBe(false);
    expect(response.body.emailSent).toBe(false);
    expect(response.body.inviteLink).toMatch(/\/invite\/[\w-]{40,}$/);

    const membership = await prisma.venueMember.findFirstOrThrow({
      where: { user: { email: "zoe@example.com" } },
    });
    expect(membership).toMatchObject({ venueId: mountLawley, role: "STAFF" });
  });

  it("refuses a second account with the same email", async () => {
    const mia = await loginAs("mia@example.com");
    await mia
      .post(`/api/venues/${mountLawley}/staff`)
      .send({ ...newPerson, email: "zoe@example.com" })
      .expect(409);
  });
});

describe("invite links", () => {
  let token: string;

  beforeAll(async () => {
    const mia = await loginAs("mia@example.com");
    const response = await mia
      .post(`/api/venues/${mountLawley}/staff`)
      .send({ ...newPerson, name: "Ben Carter", email: "ben@example.com" })
      .expect(201);
    token = tokenFrom(response.body.inviteLink);
  });

  it("stores only a hash of the token", async () => {
    const invite = await prisma.invite.findFirstOrThrow({
      where: { user: { email: "ben@example.com" } },
    });
    expect(invite.tokenHash).not.toBe(token);
  });

  it("shows who the invite is for", async () => {
    const response = await request(app)
      .get(`/api/invites/${token}`)
      .expect(200);
    expect(response.body).toEqual({
      name: "Ben Carter",
      email: "ben@example.com",
    });
  });

  it("returns 404 for a made-up token", async () => {
    await request(app).get("/api/invites/made-up-token").expect(404);
  });

  it("rejects passwords that don't match", async () => {
    await request(app)
      .post(`/api/invites/${token}/accept`)
      .send({ password: "new-password-1", confirmPassword: "different-1" })
      .expect(400);
  });

  it("sets the password, then the person can log in", async () => {
    await request(app)
      .post(`/api/invites/${token}/accept`)
      .send({ password: "ben-password-1", confirmPassword: "ben-password-1" })
      .expect(204);

    await request(app)
      .post("/api/auth/sign-in/email")
      .send({ email: "ben@example.com", password: "ben-password-1" })
      .expect(200);
  });

  it("only works once", async () => {
    await request(app)
      .post(`/api/invites/${token}/accept`)
      .send({ password: "hijack-password", confirmPassword: "hijack-password" })
      .expect(404);
  });

  it("won't create a new link for someone who already has a password", async () => {
    const mia = await loginAs("mia@example.com");
    await mia
      .post(`/api/staff/${await userId("ben@example.com")}/invite`)
      .expect(409);
  });

  it("expires after its date", async () => {
    const mia = await loginAs("mia@example.com");
    const zoeId = await userId("zoe@example.com");
    const response = await mia.post(`/api/staff/${zoeId}/invite`).expect(200);

    await prisma.invite.updateMany({
      where: { userId: zoeId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await request(app)
      .get(`/api/invites/${tokenFrom(response.body.inviteLink)}`)
      .expect(404);
  });

  it("cancels the old link when a new one is made", async () => {
    const mia = await loginAs("mia@example.com");
    const zoeId = await userId("zoe@example.com");
    const first = await mia.post(`/api/staff/${zoeId}/invite`).expect(200);
    const second = await mia.post(`/api/staff/${zoeId}/invite`).expect(200);

    await request(app)
      .get(`/api/invites/${tokenFrom(first.body.inviteLink)}`)
      .expect(404);
    await request(app)
      .get(`/api/invites/${tokenFrom(second.body.inviteLink)}`)
      .expect(200);
  });

  it("blocks a manager from making links for another venue's staff", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .post(`/api/staff/${await userId("zoe@example.com")}/invite`)
      .expect(403);
  });
});

describe("editing work details", () => {
  const details = {
    employmentType: "PART_TIME",
    jobRoles: ["BARISTA", "FRONT_OF_HOUSE"],
  };

  it("lets a manager edit staff at their venue", async () => {
    const mia = await loginAs("mia@example.com");
    const noahId = await userId("noah@example.com");
    const response = await mia
      .patch(`/api/staff/${noahId}`)
      .send(details)
      .expect(200);
    expect(response.body.employmentType).toBe("PART_TIME");
  });

  it("blocks a manager from editing another venue's staff", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .patch(`/api/staff/${await userId("noah@example.com")}`)
      .send(details)
      .expect(403);
  });

  it("blocks staff from changing their own work details", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .patch(`/api/staff/${await userId("barista@example.com")}`)
      .send({ employmentType: "FULL_TIME", jobRoles: ["STORE_MANAGER"] })
      .expect(403);
  });

  it("leaves demo logins working", async () => {
    await request(app)
      .post("/api/auth/sign-in/email")
      .send({ email: "noah@example.com", password: DEMO_PASSWORD })
      .expect(200);
  });
});
