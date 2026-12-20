import { prisma } from "../../db.js";

export function listVenuesForUser(userId: string) {
  return prisma.venue.findMany({
    where: { members: { some: { userId } } },
    orderBy: { name: "asc" },
  });
}

export function listMembers(venueId: string) {
  return prisma.venueMember.findMany({
    where: { venueId },
    select: {
      id: true,
      role: true,
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
}

export function listMemberships(userId: string) {
  return prisma.venueMember.findMany({
    where: { userId },
    select: { role: true, venue: { select: { id: true, name: true } } },
    orderBy: { venue: { name: "asc" } },
  });
}
