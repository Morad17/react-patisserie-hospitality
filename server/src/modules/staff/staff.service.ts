import type { ContactDetails } from "@velvet-cakes/shared";
import { prisma } from "../../db.js";

const staffFields = {
  id: true,
  employmentType: true,
  jobRoles: true,
  phone: true,
  emergencyContactName: true,
  emergencyContactPhone: true,
  updatedAt: true,
  homeVenue: { select: { id: true, name: true } },
  user: { select: { id: true, name: true, email: true } },
} as const;

export function listStaffAtVenue(venueId: string) {
  return prisma.staffProfile.findMany({
    where: { homeVenueId: venueId },
    select: staffFields,
    orderBy: { user: { name: "asc" } },
  });
}

export function findProfile(userId: string) {
  return prisma.staffProfile.findUnique({
    where: { userId },
    select: staffFields,
  });
}

// You can view a profile if it's yours, you're an admin,
// or you manage the venue it belongs to.
export async function canViewProfile(
  viewerId: string,
  profileUserId: string,
  homeVenueId: string,
) {
  if (viewerId === profileUserId) return true;

  const membership = await prisma.venueMember.findFirst({
    where: {
      userId: viewerId,
      OR: [{ role: "ADMIN" }, { role: "MANAGER", venueId: homeVenueId }],
    },
  });

  return membership !== null;
}

// Saves the new contact details and tells the managers of the person's
// home venue. Both happen in one transaction, so you never get one without the other.
export async function updateContactDetails(
  userId: string,
  details: ContactDetails,
) {
  return prisma.$transaction(async (tx) => {
    const profile = await tx.staffProfile.update({
      where: { userId },
      data: details,
      select: staffFields,
    });

    const managers = await tx.venueMember.findMany({
      where: {
        venueId: profile.homeVenue.id,
        role: "MANAGER",
        userId: { not: userId },
      },
      select: { userId: true },
    });

    await tx.notification.createMany({
      data: managers.map((manager) => ({
        userId: manager.userId,
        message: `${profile.user.name} updated their contact details`,
        link: `/staff/${userId}`,
      })),
    });

    return profile;
  });
}
