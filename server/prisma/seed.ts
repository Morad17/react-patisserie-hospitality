import {
  addDaysToDate,
  onboardingItems,
  perthDateOf,
  weekOf,
  weekRange,
  type Allergen,
  type CertificateType,
} from "@velvet-cakes/shared";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/db.js";
import type {
  ApplicationStage,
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

// Certificates, with expiry dates relative to the day the seed runs, so the demo always
// shows a mix of Valid, Expiring soon, Expired and Missing. Priya has none on purpose:
// the roster then warns when she's the only person on a shift.
const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) => perthDateOf(new Date(Date.now() + days * DAY_MS));

const seededCertificates: Record<string, { type: CertificateType; expiresInDays: number }[]> = {
  "manager@example.com": [
    { type: "FOOD_SAFETY_SUPERVISOR", expiresInDays: 500 },
    { type: "FIRST_AID", expiresInDays: 200 },
  ],
  "barista@example.com": [
    { type: "FOOD_HANDLER", expiresInDays: 400 },
    { type: "FIRST_AID", expiresInDays: 20 },
  ],
  "tom@example.com": [{ type: "FOOD_SAFETY_SUPERVISOR", expiresInDays: 300 }],
  "grace@example.com": [{ type: "FOOD_HANDLER", expiresInDays: -10 }],
  "leo@example.com": [{ type: "FOOD_HANDLER", expiresInDays: 100 }],
  "mia@example.com": [
    { type: "FOOD_SAFETY_SUPERVISOR", expiresInDays: 250 },
    { type: "FIRST_AID", expiresInDays: 365 },
  ],
  "noah@example.com": [{ type: "FOOD_HANDLER", expiresInDays: 15 }],
  "ava@example.com": [{ type: "FOOD_SAFETY_SUPERVISOR", expiresInDays: 400 }],
  "ethan@example.com": [{ type: "FIRST_AID", expiresInDays: 300 }],
};

// The group's product range, for the allergen register
const products: { name: string; category: string; allergens: Allergen[] }[] = [
  { name: "Butter croissant", category: "Viennoiserie", allergens: ["GLUTEN", "DAIRY", "EGG"] },
  { name: "Almond croissant", category: "Viennoiserie", allergens: ["NUTS", "GLUTEN", "DAIRY", "EGG"] },
  { name: "Pain au chocolat", category: "Viennoiserie", allergens: ["GLUTEN", "DAIRY", "EGG"] },
  { name: "Red velvet cake", category: "Cakes", allergens: ["GLUTEN", "DAIRY", "EGG"] },
  { name: "Flourless chocolate cake", category: "Cakes", allergens: ["DAIRY", "EGG"] },
  { name: "Pistachio macaron", category: "Macarons", allergens: ["NUTS", "EGG"] },
  { name: "Raspberry friand", category: "Cakes", allergens: ["NUTS", "DAIRY", "EGG"] },
  { name: "Lemon tart", category: "Tarts", allergens: ["GLUTEN", "DAIRY", "EGG"] },
  { name: "Sourdough loaf", category: "Bread", allergens: ["GLUTEN"] },
  { name: "Vegan banana bread", category: "Cakes", allergens: ["GLUTEN"] },
  { name: "Fruit salad cup", category: "Grab and go", allergens: [] },
];

async function seedProducts() {
  for (const product of products) {
    // update: {} keeps any changes managers have made in the app
    await prisma.product.upsert({ where: { name: product.name }, update: {}, create: product });
  }

  console.log(`Seeded ${products.length} products`);
}

// Some job openings with candidates at different stages, so the pipeline board has
// something to show. Only added once: after that, managers' changes are kept.
const openings: {
  venue: string;
  role: JobRole;
  employmentType: EmploymentType;
  description: string;
  applicants: { name: string; email: string; phone: string; stage: ApplicationStage; message?: string }[];
}[] = [
  {
    venue: "Velvet & Cakes Subiaco",
    role: "BARISTA",
    employmentType: "CASUAL",
    description:
      "Weekend barista for our busy Subiaco patisserie. At least a year of specialty coffee experience. Early starts, great team, staff discount on cakes.",
    applicants: [
      { name: "Sam Lee", email: "sam.lee@example.com", phone: "0491 570 301", stage: "APPLIED", message: "Two years at a specialty cafe in Leederville." },
      { name: "Olivia Brown", email: "olivia.brown@example.com", phone: "0491 570 302", stage: "TRIAL_SHIFT" },
      { name: "Jack Wilson", email: "jack.wilson@example.com", phone: "0491 570 303", stage: "OFFER" },
      { name: "Chloe Martin", email: "chloe.martin@example.com", phone: "0491 570 304", stage: "REJECTED" },
    ],
  },
  {
    venue: "Velvet & Cakes Subiaco",
    role: "PASTRY_CHEF",
    employmentType: "FULL_TIME",
    description:
      "Full-time pastry chef to lead our laminated doughs and entremets. Trade qualification and two years in a high-volume pastry kitchen.",
    applicants: [
      { name: "Lucas Taylor", email: "lucas.taylor@example.com", phone: "0491 570 305", stage: "APPLIED" },
    ],
  },
  {
    venue: "Velvet & Cakes Mount Lawley",
    role: "FRONT_OF_HOUSE",
    employmentType: "PART_TIME",
    description:
      "Friendly front of house team member for our Mount Lawley kiosk. Three to four shifts a week, including Saturdays.",
    applicants: [
      { name: "Isla Anderson", email: "isla.anderson@example.com", phone: "0491 570 306", stage: "APPLIED" },
    ],
  },
];

async function seedRecruitment() {
  if ((await prisma.jobOpening.count()) > 0) return;

  for (const { venue, applicants, ...opening } of openings) {
    const { id: venueId } = await prisma.venue.findUniqueOrThrow({ where: { name: venue } });

    await prisma.jobOpening.create({
      data: { ...opening, venueId, applications: { create: applicants } },
    });
  }

  console.log(`Seeded ${openings.length} job openings`);
}

// Eight weeks of past, published shifts at every venue, so the dashboard has history to chart.
// A week is only filled if it has no shifts yet, so this never duplicates or overwrites anything.
const HISTORY_WEEKS = 8;

async function seedShiftHistory() {
  const thisWeek = weekOf(perthDateOf(new Date()));
  const venues = await prisma.venue.findMany({
    select: { id: true, staff: { select: { userId: true, jobRoles: true } } },
  });
  let created = 0;

  for (let weeksAgo = 1; weeksAgo <= HISTORY_WEEKS; weeksAgo++) {
    const week = addDaysToDate(thisWeek, -7 * weeksAgo);
    const { start, end } = weekRange(week);

    for (const venue of venues) {
      const existing = await prisma.shift.count({
        where: { venueId: venue.id, startsAt: { gte: start, lt: end } },
      });
      if (existing > 0) continue;

      const shifts: Prisma.ShiftCreateManyInput[] = [];

      venue.staff.forEach((person, index) => {
        // Managers are rostered in their hands-on role, e.g. barista
        const role = person.jobRoles.find((jobRole) => jobRole !== "STORE_MANAGER") ?? person.jobRoles[0];
        if (!role) return;

        const kitchen = role === "PASTRY_CHEF" || role === "BAKER";

        for (let day = 0; day < 7; day++) {
          // Five days each, with days off staggered so every day has someone on
          if ((day + index) % 7 >= 5) continue;

          const date = addDaysToDate(week, day);
          const weekend = day >= 5;
          shifts.push({
            venueId: venue.id,
            userId: person.userId,
            role,
            startsAt: new Date(`${date}T${kitchen ? "05:00" : "07:00"}:00+08:00`),
            endsAt: new Date(`${date}T${kitchen ? "13:00" : weekend ? "14:00" : "15:00"}:00+08:00`),
            publishedAt: start,
          });
        }
      });

      created += (await prisma.shift.createMany({ data: shifts })).count;
    }
  }

  console.log(`Seeded ${created} past shifts`);
}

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

    for (const { type, expiresInDays } of seededCertificates[person.email] ?? []) {
      const expiresOn = inDays(expiresInDays);

      await prisma.certificate.upsert({
        where: { staffProfileId_type: { staffProfileId: staffProfile.id, type } },
        update: { expiresOn },
        create: { staffProfileId: staffProfile.id, type, expiresOn },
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

  await seedProducts();
  await seedRecruitment();
  await seedShiftHistory();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
