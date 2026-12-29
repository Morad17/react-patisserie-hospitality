import { fromNodeHeaders } from "better-auth/node";
import type { RequestHandler } from "express";
import { auth } from "../auth.js";
import { prisma } from "../db.js";
import type { Role } from "../generated/prisma/client.js";

type SessionUser = typeof auth.$Infer.Session.user;

declare global {
  namespace Express {
    interface Locals {
      user: SessionUser;
    }
  }
}

const roleLevel: Record<Role, number> = { STAFF: 1, MANAGER: 2, ADMIN: 3 };

export const requireAuth: RequestHandler = async (req, res, next) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    res.status(401).json({ error: "Please log in" });
    return;
  }

  res.locals.user = session.user;
  next();
};

export function requireRole(
  minRole: Role,
): RequestHandler<{ venueId: string }> {
  return async (req, res, next) => {
    const memberships = await prisma.venueMember.findMany({
      where: { userId: res.locals.user.id },
    });

    const allowed = memberships.some(
      (membership) =>
        membership.role === "ADMIN" ||
        (membership.venueId === req.params.venueId &&
          roleLevel[membership.role] >= roleLevel[minRole]),
    );

    if (!allowed) {
      res.status(403).json({ error: "You don't have access to this" });
      return;
    }

    next();
  };
}

// For things that belong to the whole group rather than one venue, like the product list.
// Passes if the user has at least this role at any venue.
export function requireRoleAnywhere(minRole: Role): RequestHandler {
  return async (_req, res, next) => {
    const memberships = await prisma.venueMember.findMany({
      where: { userId: res.locals.user.id },
    });

    if (!memberships.some((membership) => roleLevel[membership.role] >= roleLevel[minRole])) {
      res.status(403).json({ error: "You don't have access to this" });
      return;
    }

    next();
  };
}
