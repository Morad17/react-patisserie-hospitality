import type { ApplicationInput, ApplicationStage, OpeningInput } from "@velvet-cakes/shared";
import { prisma } from "../../db.js";
import { sendInviteEmail } from "../../lib/email.js";
import { createInvite } from "../invites/invites.service.js";
import { createStaff } from "../staff/staff.service.js";

// ---------- Public ----------

export async function listOpenJobs() {
  return prisma.jobOpening.findMany({
    where: { isOpen: true },
    select: {
      id: true,
      role: true,
      employmentType: true,
      description: true,
      createdAt: true,
      venue: { select: { name: true, suburb: true, type: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function findOpenJob(id: string) {
  return prisma.jobOpening.findFirst({
    where: { id, isOpen: true },
    select: {
      id: true,
      role: true,
      employmentType: true,
      description: true,
      venue: { select: { name: true } },
    },
  });
}

type CvFile = { originalname: string; mimetype: string; buffer: Buffer };

export async function createApplication(openingId: string, input: ApplicationInput, cv: CvFile) {
  await prisma.application.create({
    data: {
      openingId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      message: input.message || null,
      cvFileName: cv.originalname,
      cvMimeType: cv.mimetype,
      cvData: new Uint8Array(cv.buffer),
    },
  });
}

// ---------- Managers: openings ----------

export async function venueOpenings(venueId: string) {
  const openings = await prisma.jobOpening.findMany({
    where: { venueId },
    select: {
      id: true,
      role: true,
      employmentType: true,
      description: true,
      isOpen: true,
      createdAt: true,
      // Candidates still in progress (not yet hired or rejected)
      _count: {
        select: { applications: { where: { stage: { in: ["APPLIED", "TRIAL_SHIFT", "OFFER"] } } } },
      },
    },
    orderBy: [{ isOpen: "desc" }, { createdAt: "desc" }],
  });

  return openings.map(({ _count, ...opening }) => ({
    ...opening,
    activeApplicants: _count.applications,
  }));
}

export async function createOpening(venueId: string, input: OpeningInput) {
  return prisma.jobOpening.create({ data: { ...input, venueId }, select: { id: true } });
}

// Only matches openings at this venue, so the venue in the URL is enough to check permission
export async function setOpeningOpen(venueId: string, id: string, isOpen: boolean) {
  const { count } = await prisma.jobOpening.updateMany({ where: { id, venueId }, data: { isOpen } });
  return count > 0;
}

// ---------- Managers: applications ----------

const applicationFields = {
  id: true,
  name: true,
  email: true,
  phone: true,
  message: true,
  stage: true,
  createdAt: true,
  cvFileName: true, // the name only, never the file itself
  hiredUserId: true,
  opening: { select: { id: true, role: true, employmentType: true } },
} as const;

export async function venueApplications(venueId: string) {
  return prisma.application.findMany({
    where: { opening: { venueId } },
    select: applicationFields,
    orderBy: { createdAt: "asc" },
  });
}

export async function findCv(venueId: string, id: string) {
  return prisma.application.findFirst({
    where: { id, opening: { venueId }, cvData: { not: null } },
    select: { cvFileName: true, cvMimeType: true, cvData: true },
  });
}

type Application = Awaited<ReturnType<typeof venueApplications>>[number];

type MoveResult =
  | { application: Application; hired?: { userId: string; inviteLink: string; emailSent: boolean } }
  | { status: 404 | 409; error: string };

// Moves a candidate to another stage. Moving to HIRED also creates their staff account.
export async function moveApplication(
  venueId: string,
  id: string,
  stage: ApplicationStage,
): Promise<MoveResult> {
  const application = await prisma.application.findFirst({
    where: { id, opening: { venueId } },
    select: applicationFields,
  });

  if (!application) return { status: 404, error: "Application not found" };

  if (application.stage === "HIRED") {
    return { status: 409, error: "This person has already been hired" };
  }

  if (stage !== "HIRED") {
    return {
      application: await prisma.application.update({
        where: { id },
        data: { stage },
        select: applicationFields,
      }),
    };
  }

  // Hiring: create their account and staff profile from the job they applied for
  const profile = await createStaff(venueId, {
    name: application.name,
    email: application.email,
    employmentType: application.opening.employmentType,
    jobRoles: [application.opening.role],
  });

  if (!profile) {
    return { status: 409, error: "Someone with this email already has an account" };
  }

  const updated = await prisma.application.update({
    where: { id },
    data: { stage: "HIRED", hiredUserId: profile.user.id },
    select: applicationFields,
  });

  const inviteLink = await createInvite(profile.user.id);
  const emailSent = await sendInviteEmail({
    to: profile.user.email,
    name: profile.user.name,
    link: inviteLink,
  });

  return { application: updated, hired: { userId: profile.user.id, inviteLink, emailSent } };
}
