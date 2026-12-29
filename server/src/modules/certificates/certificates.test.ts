import { certificateStatus } from "@velvet-cakes/shared";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId, venueId } from "../../../test/helpers.js";
import { app } from "../../app.js";

type Certificate = { type: string; status: string; expiresOn: string | null };
const find = (list: Certificate[], type: string) => list.find((c) => c.type === type);

let priyaId: string;
let baristaId: string;

beforeAll(async () => {
  priyaId = await userId("priya@example.com");
  baristaId = await userId("barista@example.com");
});

describe("certificate status", () => {
  const today = "2027-03-01";

  it("is valid when it expires more than 30 days away", () => {
    expect(certificateStatus("2027-04-15", today)).toBe("VALID");
  });

  it("is expiring within 30 days", () => {
    expect(certificateStatus("2027-03-31", today)).toBe("EXPIRING");
  });

  it("is still usable on its expiry date", () => {
    expect(certificateStatus("2027-03-01", today)).toBe("EXPIRING");
  });

  it("is expired the day after", () => {
    expect(certificateStatus("2027-02-28", today)).toBe("EXPIRED");
  });
});

describe("certificates", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get(`/api/staff/${priyaId}/certificates`).expect(401);
  });

  it("lets staff see their own, with a status for each type", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista.get(`/api/staff/${baristaId}/certificates`).expect(200);

    expect(response.body).toHaveLength(3);
    expect(find(response.body, "FOOD_HANDLER")?.status).toBe("VALID");
    expect(find(response.body, "FIRST_AID")?.status).toBe("EXPIRING"); // seeded to expire in 20 days
    expect(find(response.body, "FOOD_SAFETY_SUPERVISOR")?.status).toBe("MISSING");
  });

  it("blocks staff from seeing someone else's", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.get(`/api/staff/${priyaId}/certificates`).expect(403);
  });

  it("blocks staff from adding their own", async () => {
    const priya = await loginAs("priya@example.com");
    await priya
      .put(`/api/staff/${priyaId}/certificates/FOOD_HANDLER`)
      .send({ expiresOn: "2030-01-01" })
      .expect(403);
  });

  it("lets a manager add and remove a certificate", async () => {
    const manager = await loginAs("manager@example.com");

    const added = await manager
      .put(`/api/staff/${priyaId}/certificates/FOOD_HANDLER`)
      .send({ expiresOn: "2030-01-01", reference: "FH-1234" })
      .expect(200);
    expect(find(added.body, "FOOD_HANDLER")).toMatchObject({ status: "VALID", expiresOn: "2030-01-01" });

    const removed = await manager.delete(`/api/staff/${priyaId}/certificates/FOOD_HANDLER`).expect(200);
    expect(find(removed.body, "FOOD_HANDLER")?.status).toBe("MISSING");
  });

  it("returns 404 for a type that doesn't exist", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .put(`/api/staff/${priyaId}/certificates/FORKLIFT`)
      .send({ expiresOn: "2030-01-01" })
      .expect(404);
  });

  it("rejects a missing expiry date", async () => {
    const manager = await loginAs("manager@example.com");
    await manager.put(`/api/staff/${priyaId}/certificates/FIRST_AID`).send({}).expect(400);
  });

  it("blocks a manager from another venue", async () => {
    const tom = await loginAs("tom@example.com");
    await tom
      .put(`/api/staff/${priyaId}/certificates/FIRST_AID`)
      .send({ expiresOn: "2030-01-01" })
      .expect(403);
  });

  it("gives managers a venue overview", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .get(`/api/venues/${await venueId("Subiaco")}/compliance/certificates`)
      .expect(200);

    const priya = response.body.find((row: { user: { id: string } }) => row.user.id === priyaId);
    expect(priya.certificates.every((c: Certificate) => c.status === "MISSING")).toBe(true);
  });

  it("blocks staff from the venue overview", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.get(`/api/venues/${await venueId("Subiaco")}/compliance/certificates`).expect(403);
  });
});
