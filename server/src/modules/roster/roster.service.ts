import {
  FOOD_SAFETY_CERTIFICATES,
  weekRange,
  perthDateOf,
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
      // Only fetch food safety certificates, to answer "is this person trained?"
      staffProfile: {
        select: {
          certificates: {
            where: { type: { in: FOOD_SAFETY_CERTIFICATES } },
            select: { expiresOn: true },
          },
        },
      },
    },
  },
} satisfies Prisma.ShiftSelect;

type ShiftRow = Prisma.ShiftGetPayload<{ select: typeof shiftFields }>;

// Turns the database row into what the API sends: a simple yes/no instead of the certificates.
// Trained means a food safety certificate that's still valid on the day of this shift.
function toShift({ user: { staffProfile, ...user }, ...shift }: ShiftRow) {
  const shiftDate = perthDateOf(shift.startsAt);

  return {
    ...shift,
    user: {
      ...user,
      foodSafetyTrained:
        staffProfile?.certificates.some((certificate) => certificate.expiresOn >= shiftDate) ?? false,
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

  // Every "can't work" day this week for the people on the roster, in one query
  const unavailable = await prisma.unavailability.findMany({
    where: {
      userId: { in: [...new Set(shifts.map((shift) => shift.user.id))] },
      date: { gte: week, lt: perthDateOf(end) },
    },
    select: { userId: true, date: true },
  });

  const daysOff = new Set(
    unavailable.map(({ userId, date }) => `${userId}:${date}`),
  );

  return shifts.map((shift) => ({
    ...toShift(shift),
    unavailable: daysOff.has(`${shift.user.id}:${perthDateOf(shift.startsAt)}`),
  }));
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
    data: { ...input, publishedAt: null }, // any change needs publishing again
    select: shiftFields,
  });
}

export async function deleteShift(shiftId: string) {
  await prisma.shift.delete({ where: { id: shiftId } });
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const weekLabel = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

// Copies last week's shifts into an empty week, as drafts
export async function copyPreviousWeek(venueId: string, week: string) {
  const { start, end } = weekRange(week);

  const existing = await prisma.shift.count({
    where: { venueId, startsAt: { gte: start, lt: end } },
  });

  if (existing > 0) {
    return {
      error: "This week already has shifts, so nothing was copied",
    } as const;
  }

  const previous = await prisma.shift.findMany({
    where: {
      venueId,
      startsAt: { gte: new Date(start.getTime() - WEEK_MS), lt: start },
    },
    select: {
      userId: true,
      role: true,
      startsAt: true,
      endsAt: true,
      user: {
        select: {
          staffProfile: { select: { homeVenueId: true, jobRoles: true } },
        },
      },
    },
  });

  // Skip anyone who has left this venue or is no longer trained for that role
  const copyable = previous.filter(
    ({ role, user: { staffProfile } }) =>
      staffProfile?.homeVenueId === venueId &&
      staffProfile.jobRoles.includes(role),
  );

  await prisma.shift.createMany({
    data: copyable.map((shift) => ({
      venueId,
      userId: shift.userId,
      role: shift.role,
      startsAt: new Date(shift.startsAt.getTime() + WEEK_MS),
      endsAt: new Date(shift.endsAt.getTime() + WEEK_MS),
    })),
  });

  return {
    copied: copyable.length,
    skipped: previous.length - copyable.length,
  };
}

// Publishes the week's drafts and tells each person with a newly published shift
export async function publishWeek(venueId: string, week: string) {
  const { start, end } = weekRange(week);

  const drafts = await prisma.shift.findMany({
    where: { venueId, startsAt: { gte: start, lt: end }, publishedAt: null },
    select: { id: true, userId: true },
  });

  if (drafts.length === 0) return { published: 0 };

  const venue = await prisma.venue.findUniqueOrThrow({
    where: { id: venueId },
    select: { name: true },
  });

  const userIds = [...new Set(drafts.map((shift) => shift.userId))];
  const label = weekLabel.format(new Date(`${week}T00:00:00Z`));

  // Both happen, or neither does
  await prisma.$transaction([
    prisma.shift.updateMany({
      where: { id: { in: drafts.map((shift) => shift.id) } },
      data: { publishedAt: new Date() },
    }),
    prisma.notification.createMany({
      data: userIds.map((userId) => ({
        userId,
        message: `Your shifts at ${venue.name} for the week of ${label} have been published`,
        link: "/my-shifts",
      })),
    }),
  ]);

  return { published: drafts.length };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MY_SHIFTS_DAYS = 28;

// A person's own published shifts, from the start of today (Perth time) for the next four weeks
export async function getMyShifts(userId: string) {
  const startOfToday = new Date(`${perthDateOf(new Date())}T00:00:00+08:00`);

  return prisma.shift.findMany({
    where: {
      userId,
      publishedAt: { not: null },
      startsAt: {
        gte: startOfToday,
        lt: new Date(startOfToday.getTime() + MY_SHIFTS_DAYS * DAY_MS),
      },
    },
    select: {
      id: true,
      role: true,
      startsAt: true,
      endsAt: true,
      venue: { select: { id: true, name: true } },
      swapRequests: {
        where: { status: "PENDING" },
        select: { id: true, target: { select: { name: true } } },
      },
    },
    orderBy: { startsAt: "asc" },
  });
}
