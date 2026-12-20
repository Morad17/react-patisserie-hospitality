import { prisma } from "../src/db.js";
import type { Prisma } from "../src/generated/prisma/client.js";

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

async function main() {
  for (const venue of venues) {
    await prisma.venue.upsert({
      where: { name: venue.name },
      update: venue,
      create: venue,
    });
  }

  console.log(`Seeded ${venues.length} venues`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
