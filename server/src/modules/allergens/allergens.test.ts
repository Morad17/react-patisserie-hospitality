import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { loginAs } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { prisma } from "../../db.js";

const NAME = "Test hazelnut eclair";

afterAll(async () => {
  await prisma.product.deleteMany({ where: { name: { startsWith: "Test " } } });
});

describe("allergen register", () => {
  let productId: string;

  it("returns 401 when logged out", async () => {
    await request(app).get("/api/products").expect(401);
  });

  it("lets staff read the register", async () => {
    const barista = await loginAs("barista@example.com");
    const response = await barista.get("/api/products").expect(200);

    const croissant = response.body.find((p: { name: string }) => p.name === "Almond croissant");
    expect(croissant.allergens).toEqual(expect.arrayContaining(["NUTS", "GLUTEN"]));
  });

  it("blocks staff from adding products", async () => {
    const barista = await loginAs("barista@example.com");
    await barista.post("/api/products").send({ name: NAME, allergens: [] }).expect(403);
  });

  it("lets a manager add a product", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .post("/api/products")
      .send({ name: NAME, category: "Pastries", allergens: ["NUTS", "DAIRY"] })
      .expect(201);

    productId = response.body.id;
    expect(response.body.allergens).toEqual(["NUTS", "DAIRY"]);
  });

  it("rejects a duplicate name, ignoring capitals", async () => {
    const manager = await loginAs("manager@example.com");
    await manager.post("/api/products").send({ name: NAME.toUpperCase(), allergens: [] }).expect(409);
  });

  it("rejects an empty name", async () => {
    const manager = await loginAs("manager@example.com");
    await manager.post("/api/products").send({ name: " ", allergens: [] }).expect(400);
  });

  it("lets a manager change the allergens", async () => {
    const manager = await loginAs("manager@example.com");
    const response = await manager
      .put(`/api/products/${productId}`)
      .send({ name: NAME, allergens: ["NUTS", "DAIRY", "EGG"] })
      .expect(200);

    expect(response.body.allergens).toEqual(["NUTS", "DAIRY", "EGG"]);
  });

  it("lets a manager delete a product", async () => {
    const manager = await loginAs("manager@example.com");
    await manager.delete(`/api/products/${productId}`).expect(204);
    await manager.delete(`/api/products/${productId}`).expect(404);
  });
});
