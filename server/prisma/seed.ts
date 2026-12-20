import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/db.js";
import type { Prisma, Role } from "../src/generated/prisma/client.js";

const DEMO_PASSWORD = "velvet-demo-2026";

const venues: Prisma.VenueCreateInput[] = [
  {
    name: "Velvet & Cakes Osborne Park",
    suburb: "Osborne Park",
    type: "PATISSERIE",
  },
  { name: "Velvet & Cakes Subiaco", suburb: "Subiaco", type: "PATISSERIE" },
  {
    name: "Velvet & Cakes Mount Lawley",
    suburb: "Mount Lawley",
    type: "KIOSK",
  },
  { name: "Velvet & Cakes Belmont", suburb: "Belmont", type: "KIOSK" },
];

const subiaco = "Velvet & Cakes Subiaco";

const demoUsers: {
  name: string;
  email: string;
  role: Role;
  venues: string[];
}[] = [
  {
    name: "Demo Admin",
    email: "admin@example.com",
    role: "ADMIN",
    venues: venues.map((venue) => venue.name),
  },
  {
    name: "Demo Manager",
    email: "manager@example.com",
    role: "MANAGER",
    venues: [subiaco],
  },
  {
    name: "Demo Barista",
    email: "barista@example.com",
    role: "STAFF",
    venues: [subiaco],
  },
];

async function seedVenues() {
  for (const venue of venues) {
    await prisma.venue.upsert({
      where: { name: venue.name },
      update: venue,
      create: venue,
    });
  }

  console.log(`Seeded ${venues.length} venues`);
}

async function seedDemoUsers() {
  for (const demo of demoUsers) {
    const id = randomUUID();

    const user = await prisma.user.upsert({
      where: { email: demo.email },
      update: { name: demo.name },
      create: {
        id,
        name: demo.name,
        email: demo.email,
        emailVerified: true,
        accounts: {
          create: {
            id: randomUUID(),
            accountId: id,
            providerId: "credential",
            password: await hashPassword(DEMO_PASSWORD),
          },
        },
      },
    });

    for (const venueName of demo.venues) {
      const venue = await prisma.venue.findUniqueOrThrow({
        where: { name: venueName },
      });

      await prisma.venueMember.upsert({
        where: { userId_venueId: { userId: user.id, venueId: venue.id } },
        update: { role: demo.role },
        create: { userId: user.id, venueId: venue.id, role: demo.role },
      });
    }
  }

  console.log(`Seeded ${demoUsers.length} demo users`);
}

async function main() {
  await seedVenues();
  await seedDemoUsers();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
