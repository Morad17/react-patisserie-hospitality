import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { loginAs, userId } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

let notificationId: string;

beforeAll(async () => {
  const notification = await prisma.notification.create({
    data: {
      userId: await userId("manager@example.com"),
      message: "Test notification",
    },
  });
  notificationId = notification.id;
});

describe("notifications", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get("/api/notifications").expect(401);
  });

  it("lists your own notifications", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager.get("/api/notifications").expect(200);
    expect(response.body.map((n: { id: string }) => n.id)).toContain(
      notificationId,
    );
  });

  it("doesn't show you other people's notifications", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista.get("/api/notifications").expect(200);
    expect(response.body.map((n: { id: string }) => n.id)).not.toContain(
      notificationId,
    );
  });

  it("blocks marking someone else's notification as read", async () => {
    const barista = await loginAs("barista@example.com");
    await barista
      .patch(`/api/notifications/${notificationId}/read`)
      .expect(404);
  });

  it("marks your own notification as read", async () => {
    const manager = await loginAs("manager@example.com");
    await manager
      .patch(`/api/notifications/${notificationId}/read`)
      .expect(204);
    await manager
      .patch(`/api/notifications/${notificationId}/read`)
      .expect(204);

    const notification = await prisma.notification.findUniqueOrThrow({
      where: { id: notificationId },
    });
    expect(notification.readAt).not.toBeNull();
  });
});
