import type { SwapRequestInput } from "@velvet-cakes/shared";
import { prisma } from "../../db.js";
import type { JobRole, SwapStatus } from "../../generated/prisma/client.js";

type ShiftToSwap = { id: string; role: JobRole; venueId: string };

// A published shift of mine that hasn't started yet. Only these can be swapped.
export async function findOwnUpcomingShift(userId: string, shiftId: string) {
  return prisma.shift.findFirst({
    where: { id: shiftId, userId, publishedAt: { not: null }, startsAt: { gt: new Date() } },
    select: { id: true, role: true, venueId: true },
  });
}

// Colleagues at the same venue who are trained for the shift's role
export async function eligibleColleagues(shift: ShiftToSwap, userId: string) {
  const profiles = await prisma.staffProfile.findMany({
    where: { homeVenueId: shift.venueId, jobRoles: { has: shift.role }, userId: { not: userId } },
    select: { user: { select: { id: true, name: true } } },
    orderBy: { user: { name: "asc" } },
  });

  return profiles.map((profile) => profile.user);
}

// Either the new request, or an HTTP status and message explaining why not
type CreateSwapResult =
  | { request: { id: string; status: SwapStatus } }
  | { status: 400 | 404 | 409; error: string };

export async function createSwapRequest(
  userId: string,
  input: SwapRequestInput,
): Promise<CreateSwapResult> {
  const shift = await findOwnUpcomingShift(userId, input.shiftId);
  if (!shift) return { status: 404, error: "Shift not found" } as const;

  const target = (await eligibleColleagues(shift, userId)).find(
    (colleague) => colleague.id === input.targetUserId,
  );
  if (!target) return { status: 400, error: "That person can't take this shift" } as const;

  const waiting = await prisma.swapRequest.count({ where: { shiftId: shift.id, status: "PENDING" } });
  if (waiting > 0) return { status: 409, error: "This shift already has a swap request" } as const;

  const [requester, managers] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } }),
    prisma.venueMember.findMany({
      where: { venueId: shift.venueId, role: "MANAGER" },
      select: { userId: true },
    }),
  ]);

  const [request] = await prisma.$transaction([
    prisma.swapRequest.create({
      data: { shiftId: shift.id, requesterId: userId, targetId: target.id, note: input.note || null },
      select: { id: true, status: true },
    }),
    prisma.notification.createMany({
      data: managers.map((manager) => ({
        userId: manager.userId,
        message: `${requester.name} wants to swap a shift with ${target.name}`,
        link: `/venues/${shift.venueId}/roster`,
      })),
    }),
  ]);

  return { request };
}

// Only works on my own request while it's still waiting
export async function cancelSwapRequest(userId: string, id: string) {
  const { count } = await prisma.swapRequest.updateMany({
    where: { id, requesterId: userId, status: "PENDING" },
    data: { status: "CANCELLED" },
  });

  return count > 0;
}

export async function listVenueSwapRequests(venueId: string) {
  return prisma.swapRequest.findMany({
    where: { status: "PENDING", shift: { venueId } },
    select: {
      id: true,
      note: true,
      createdAt: true,
      requester: { select: { name: true } },
      target: { select: { name: true } },
      shift: { select: { id: true, role: true, startsAt: true, endsAt: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

// Returns the new status, or null if there's no waiting request with this id at this venue
export async function decideSwapRequest(
  venueId: string,
  id: string,
  approve: boolean,
  managerId: string,
) {
  const request = await prisma.swapRequest.findFirst({
    where: { id, status: "PENDING", shift: { venueId } },
    select: {
      shiftId: true,
      requesterId: true,
      targetId: true,
      requester: { select: { name: true } },
      target: { select: { name: true } },
    },
  });

  if (!request) return null;

  const status = approve ? "APPROVED" : "DECLINED";

  const notifications = approve
    ? [
        {
          userId: request.requesterId,
          message: `Your shift swap with ${request.target.name} was approved`,
          link: "/my-shifts",
        },
        {
          userId: request.targetId,
          message: `You've picked up a shift from ${request.requester.name} (shift swap)`,
          link: "/my-shifts",
        },
      ]
    : [
        {
          userId: request.requesterId,
          message: `Your shift swap with ${request.target.name} was declined`,
          link: "/my-shifts",
        },
      ];

  // All of these happen together, or none of them do
  await prisma.$transaction([
    prisma.swapRequest.update({
      where: { id },
      data: { status, decidedById: managerId, decidedAt: new Date() },
    }),
    ...(approve
      ? [prisma.shift.update({ where: { id: request.shiftId }, data: { userId: request.targetId } })]
      : []),
    prisma.notification.createMany({ data: notifications }),
  ]);

  return status;
}
