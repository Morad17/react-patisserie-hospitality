import { createHash, randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../../db.js";

const INVITE_DAYS = 7;

// We only store a hash of the token, like a password. If someone could read
// the database, they still couldn't use the invite links in it.
function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function appUrl() {
  return process.env.BETTER_AUTH_URL ?? "http://localhost:5173";
}

// Creates a new invite link and cancels any older unused ones for this person.
export async function createInvite(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.invite.deleteMany({ where: { userId, usedAt: null } }),
    prisma.invite.create({
      data: { userId, tokenHash: hashToken(token), expiresAt },
    }),
  ]);

  return `${appUrl()}/invite/${token}`;
}

export function findValidInvite(token: string) {
  return prisma.invite.findFirst({
    where: {
      tokenHash: hashToken(token),
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      user: { select: { id: true, name: true, email: true } },
    },
  });
}

// Sets the person's password and marks the invite as used, in one transaction.
// Returns false if the invite was used in the meantime.
export async function acceptInvite(
  inviteId: string,
  userId: string,
  password: string,
) {
  const hashedPassword = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.invite.updateMany({
      where: { id: inviteId, usedAt: null },
      data: { usedAt: new Date() },
    });

    if (claimed.count === 0) return false;

    await tx.account.create({
      data: {
        id: randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashedPassword,
      },
    });

    await tx.user.update({
      where: { id: userId },
      data: { emailVerified: true },
    });

    return true;
  });
}
