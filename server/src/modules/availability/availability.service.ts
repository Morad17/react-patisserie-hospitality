import { perthDateOf, type UnavailabilityInput } from "@velvet-cakes/shared";
import { prisma } from "../../db.js";

const fields = { id: true, date: true, reason: true } as const;

export function todayInPerth() {
  return perthDateOf(new Date());
}

// Today and later only: past days don't matter any more
export async function listUnavailability(userId: string) {
  return prisma.unavailability.findMany({
    where: { userId, date: { gte: todayInPerth() } },
    orderBy: { date: "asc" },
    select: fields,
  });
}

// Adding the same day twice just updates the reason
export async function addUnavailability(
  userId: string,
  input: UnavailabilityInput,
) {
  const reason = input.reason || null;

  return prisma.unavailability.upsert({
    where: { userId_date: { userId, date: input.date } },
    update: { reason },
    create: { userId, date: input.date, reason },
    select: fields,
  });
}

// Returns false if there was nothing to delete, which includes someone else's entry
export async function removeUnavailability(userId: string, id: string) {
  const { count } = await prisma.unavailability.deleteMany({
    where: { id, userId },
  });
  return count > 0;
}
