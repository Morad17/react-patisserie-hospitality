import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db.js";

export const DEMO_PASSWORD = "velvet-demo-2026";

export async function loginAs(email: string) {
  const agent = request.agent(app);

  await agent
    .post("/api/auth/sign-in/email")
    .send({ email, password: DEMO_PASSWORD })
    .expect(200);

  return agent;
}

export async function venueId(suburb: string) {
  const venue = await prisma.venue.findFirstOrThrow({ where: { suburb } });
  return venue.id;
}

export async function userId(email: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return user.id;
}
