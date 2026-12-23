import {
  onboardingItemKeys,
  type ContactDetails,
  type NewStaff,
  type StaffDetails,
} from "@velvet-cakes/shared";
import { randomUUID } from "node:crypto";
import { prisma } from "../../db.js";
import type { Prisma } from "../../generated/prisma/client.js";

const staffFields = {
  id: true,
  employmentType: true,
  jobRoles: true,
  phone: true,
  emergencyContactName: true,
  emergencyContactPhone: true,
  updatedAt: true,
  homeVenue: { select: { id: true, name: true } },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      accounts: { where: { providerId: "credential" }, select: { id: true } },
    },
  },
  // How many checklist items are done. Only counts items that are still on the list.
  _count: {
    select: {
      onboardingTasks: { where: { item: { in: [...onboardingItemKeys] } } },
    },
  },
} satisfies Prisma.StaffProfileSelect;

type StaffRow = Prisma.StaffProfileGetPayload<{ select: typeof staffFields }>;

// Turns the database row into what the API sends: a yes/no for "has set a password"
// instead of their login accounts, and a simple number for onboarding progress.
function toStaff({
  user: { accounts, ...user },
  _count,
  ...profile
}: StaffRow) {
  return {
    ...profile,
    user,
    hasPassword: accounts.length > 0,
    onboardingDone: _count.onboardingTasks,
  };
}

export async function listStaffAtVenue(venueId: string) {
  const rows = await prisma.staffProfile.findMany({
    where: { homeVenueId: venueId },
    select: staffFields,
    orderBy: { user: { name: "asc" } },
  });

  return rows.map(toStaff);
}

export async function findProfile(userId: string) {
  const row = await prisma.staffProfile.findUnique({
    where: { userId },
    select: staffFields,
  });

  return row ? toStaff(row) : null;
}

// Admins can manage anyone. Managers can manage staff whose home venue they manage.
export async function canManageStaff(viewerId: string, homeVenueId: string) {
  const membership = await prisma.venueMember.findFirst({
    where: {
      userId: viewerId,
      OR: [{ role: "ADMIN" }, { role: "MANAGER", venueId: homeVenueId }],
    },
  });

  return membership !== null;
}

// You can view a profile if it's yours, or if you can manage it.
export async function canViewProfile(
  viewerId: string,
  profileUserId: string,
  homeVenueId: string,
) {
  if (viewerId === profileUserId) return true;
  return canManageStaff(viewerId, homeVenueId);
}

// Returns null if someone with that email already exists.
export async function createStaff(venueId: string, input: NewStaff) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existing) return null;

  const user = await prisma.user.create({
    data: {
      id: randomUUID(),
      name: input.name,
      email: input.email,
      memberships: { create: { venueId, role: "STAFF" } },
      staffProfile: {
        create: {
          homeVenueId: venueId,
          employmentType: input.employmentType,
          jobRoles: input.jobRoles,
        },
      },
    },
  });

  return findProfile(user.id);
}

export async function updateStaffDetails(
  userId: string,
  details: StaffDetails,
) {
  const row = await prisma.staffProfile.update({
    where: { userId },
    data: details,
    select: staffFields,
  });

  return toStaff(row);
}

// Saves the new contact details and tells the managers of the person's
// home venue. Both happen in one transaction, so you never get one without the other.
export async function updateContactDetails(
  userId: string,
  details: ContactDetails,
) {
  return prisma.$transaction(async (tx) => {
    const row = await tx.staffProfile.update({
      where: { userId },
      data: details,
      select: staffFields,
    });

    const managers = await tx.venueMember.findMany({
      where: {
        venueId: row.homeVenue.id,
        role: "MANAGER",
        userId: { not: userId },
      },
      select: { userId: true },
    });

    await tx.notification.createMany({
      data: managers.map((manager) => ({
        userId: manager.userId,
        message: `${row.user.name} updated their contact details`,
        link: `/staff/${userId}`,
      })),
    });

    return toStaff(row);
  });
}
