import { onboardingItems } from "@velvet-cakes/shared";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/db.js";
import type {
  EmploymentType,
  JobRole,
  Prisma,
  Role,
} from "../src/generated/prisma/client.js";

const DEMO_PASSWORD = "velvet-demo-2026";

const OSBORNE_PARK = "Velvet & Cakes Osborne Park";
const SUBIACO = "Velvet & Cakes Subiaco";
const MOUNT_LAWLEY = "Velvet & Cakes Mount Lawley";
const BELMONT = "Velvet & Cakes Belmont";

const venues: Prisma.VenueCreateInput[] = [
  { name: OSBORNE_PARK, suburb: "Osborne Park", type: "PATISSERIE" },
  { name: SUBIACO, suburb: "Subiaco", type: "PATISSERIE" },
  { name: MOUNT_LAWLEY, suburb: "Mount Lawley", type: "KIOSK" },
  { name: BELMONT, suburb: "Belmont", type: "KIOSK" },
];

type Person = {
  name: string;
  email: string;
  role: Role;
  venues: string[];
  profile?: {
    employmentType: EmploymentType;
    jobRoles: JobRole[];
    phone: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  };
};

// 0491 570 xxx numbers are reserved for fiction in Australia, so none of these are real.
const people: Person[] = [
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
    venues: [SUBIACO],
    profile: {
      employmentType: "FULL_TIME",
      jobRoles: ["STORE_MANAGER", "BARISTA"],
      phone: "0491 570 101",
      emergencyContactName: "Sam Manager",
      emergencyContactPhone: "0491 570 201",
    },
  },
  {
    name: "Demo Barista",
    email: "barista@example.com",
    role: "STAFF",
    venues: [SUBIACO],
    profile: {
      employmentType: "CASUAL",
      jobRoles: ["BARISTA", "FRONT_OF_HOUSE"],
      phone: "0491 570 102",
      emergencyContactName: "Alex Barista",
      emergencyContactPhone: "0491 570 202",
    },
  },
  {
    name: "Priya Shah",
    email: "priya@example.com",
    role: "STAFF",
    venues: [SUBIACO],
    profile: {
      employmentType: "PART_TIME",
      jobRoles: ["PASTRY_CHEF"],
      phone: "0491 570 103",
      emergencyContactName: "Ravi Shah",
      emergencyContactPhone: "0491 570 203",
    },
  },
  {
    name: "Tom Nguyen",
    email: "tom@example.com",
    role: "MANAGER",
    venues: [OSBORNE_PARK],
    profile: {
      employmentType: "FULL_TIME",
      jobRoles: ["STORE_MANAGER", "PASTRY_CHEF"],
      phone: "0491 570 104",
      emergencyContactName: "Linh Nguyen",
      emergencyContactPhone: "0491 570 204",
    },
  },
  {
    name: "Grace O'Brien",
    email: "grace@example.com",
    role: "STAFF",
    venues: [OSBORNE_PARK],
    profile: {
      employmentType: "FULL_TIME",
      jobRoles: ["BAKER"],
      phone: "0491 570 105",
      emergencyContactName: "Sean O'Brien",
      emergencyContactPhone: "0491 570 205",
    },
  },
  {
    name: "Leo Rossi",
    email: "leo@example.com",
    role: "STAFF",
    venues: [OSBORNE_PARK],
    profile: {
      employmentType: "CASUAL",
      jobRoles: ["BARISTA", "FRONT_OF_HOUSE"],
      phone: "0491 570 106",
      emergencyContactName: "Maria Rossi",
      emergencyContactPhone: "0491 570 206",
    },
  },
  {
    name: "Mia Thompson",
    email: "mia@example.com",
    role: "MANAGER",
    venues: [MOUNT_LAWLEY],
    profile: {
      employmentType: "FULL_TIME",
      jobRoles: ["STORE_MANAGER", "BARISTA"],
      phone: "0491 570 107",
      emergencyContactName: "Jack Thompson",
      emergencyContactPhone: "0491 570 207",
    },
  },
  {
    name: "Noah Kim",
    email: "noah@example.com",
    role: "STAFF",
    venues: [MOUNT_LAWLEY],
    profile: {
      employmentType: "CASUAL",
      jobRoles: ["BARISTA"],
      phone: "0491 570 108",
      emergencyContactName: "Ji-woo Kim",
      emergencyContactPhone: "0491 570 208",
    },
  },
  {
    name: "Ava Patel",
    email: "ava@example.com",
    role: "MANAGER",
    venues: [BELMONT],
    profile: {
      employmentType: "FULL_TIME",
      jobRoles: ["STORE_MANAGER", "FRONT_OF_HOUSE"],
      phone: "0491 570 109",
      emergencyContactName: "Dev Patel",
      emergencyContactPhone: "0491 570 209",
    },
  },
  {
    name: "Ethan Walker",
    email: "ethan@example.com",
    role: "STAFF",
    venues: [BELMONT],
    profile: {
      employmentType: "PART_TIME",
      jobRoles: ["BARISTA", "FRONT_OF_HOUSE"],
      phone: "0491 570 110",
      emergencyContactName: "Kate Walker",
      emergencyContactPhone: "0491 570 210",
    },
  },
];
// Most seeded staff have finished onboarding. These people are part-way through,
// so the demo has something to show. The number is how many items they've done.
const onboardingInProgress: Record<string, number> = {
  "priya@example.com": 3,
  "noah@example.com": 5,
  "ethan@example.com": 1,
};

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

async function seedPerson(person: Person) {
  const id = randomUUID();

  const user = await prisma.user.upsert({
    where: { email: person.email },
    update: { name: person.name },
    create: {
      id,
      name: person.name,
      email: person.email,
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

  for (const venueName of person.venues) {
    const venue = await prisma.venue.findUniqueOrThrow({
      where: { name: venueName },
    });

    await prisma.venueMember.upsert({
      where: { userId_venueId: { userId: user.id, venueId: venue.id } },
      update: { role: person.role },
      create: { userId: user.id, venueId: venue.id, role: person.role },
    });
  }

  if (person.profile) {
    const homeVenue = await prisma.venue.findUniqueOrThrow({
      where: { name: person.venues[0] },
    });
    const profile = { ...person.profile, homeVenueId: homeVenue.id };

    const staffProfile = await prisma.staffProfile.upsert({
      where: { userId: user.id },
      update: profile,
      create: { ...profile, userId: user.id },
    });

    const itemsDone =
      onboardingInProgress[person.email] ?? onboardingItems.length;

    for (const { key } of onboardingItems.slice(0, itemsDone)) {
      await prisma.onboardingTask.upsert({
        where: {
          staffProfileId_item: { staffProfileId: staffProfile.id, item: key },
        },
        update: {},
        create: { staffProfileId: staffProfile.id, item: key },
      });
    }
  }
}

async function main() {
  await seedVenues();

  for (const person of people) {
    await seedPerson(person);
  }

  console.log(`Seeded ${people.length} people`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
