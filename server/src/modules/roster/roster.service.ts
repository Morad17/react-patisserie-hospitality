import { weekRange, type ShiftInput } from "@velvet-cakes/shared";
import { prisma } from "../../db.js";

const shiftFields = {
  id: true,
  role: true,
  startsAt: true,
  endsAt: true,
  publishedAt: true,
  user: { select: { id: true, name: true } },
} as const;

export async function getRoster(venueId: string, week: string) {
  const { start, end } = weekRange(week);

  return prisma.shift.findMany({
    where: { venueId, startsAt: { gte: start, lt: end } },
    select: shiftFields,
    orderBy: { startsAt: "asc" },
  });
}

// Returns an error message if this person can't work this role at this venue, or null if they can
export async function checkStaffCanWork(venueId: string, input: ShiftInput) {
  const profile = await prisma.staffProfile.findUnique({
    where: { userId: input.userId },
    select: { homeVenueId: true, jobRoles: true },
  });

  if (!profile || profile.homeVenueId !== venueId) {
    return "This person doesn't work at this venue";
  }

  if (!profile.jobRoles.includes(input.role)) {
    return "This person isn't trained for that role";
  }

  return null;
}

export async function createShift(venueId: string, input: ShiftInput) {
  return prisma.shift.create({
    data: { ...input, venueId },
    select: shiftFields,
  });
}

// Only finds shifts at this venue, so a manager can't change another venue's shift by guessing its id
export async function findShift(venueId: string, shiftId: string) {
  return prisma.shift.findFirst({
    where: { id: shiftId, venueId },
    select: { id: true },
  });
}

export async function updateShift(shiftId: string, input: ShiftInput) {
  return prisma.shift.update({
    where: { id: shiftId },
    data: input,
    select: shiftFields,
  });
}

export async function deleteShift(shiftId: string) {
  await prisma.shift.delete({ where: { id: shiftId } });
}
