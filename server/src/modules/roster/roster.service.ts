import {
  FOOD_SAFETY_ITEM,
  weekRange,
  type ShiftInput,
} from "@velvet-cakes/shared";
import { prisma } from "../../db.js";
import type { Prisma } from "../../generated/prisma/client.js";

const shiftFields = {
  id: true,
  role: true,
  startsAt: true,
  endsAt: true,
  publishedAt: true,
  user: {
    select: {
      id: true,
      name: true,
      // Only fetch the food safety item, to answer "is this person trained?"
      staffProfile: {
        select: {
          onboardingTasks: {
            where: { item: FOOD_SAFETY_ITEM },
            select: { id: true },
          },
        },
      },
    },
  },
} satisfies Prisma.ShiftSelect;

type ShiftRow = Prisma.ShiftGetPayload<{ select: typeof shiftFields }>;

// Turns the database row into what the API sends: a simple yes/no instead of the onboarding rows
function toShift({ user: { staffProfile, ...user }, ...shift }: ShiftRow) {
  return {
    ...shift,
    user: {
      ...user,
      foodSafetyTrained: (staffProfile?.onboardingTasks.length ?? 0) > 0,
    },
  };
}

export async function getRoster(venueId: string, week: string) {
  const { start, end } = weekRange(week);

  const shifts = await prisma.shift.findMany({
    where: { venueId, startsAt: { gte: start, lt: end } },
    select: shiftFields,
    orderBy: { startsAt: "asc" },
  });

  return shifts.map(toShift);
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
