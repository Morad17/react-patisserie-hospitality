import type { EmploymentType, JobRole } from "@velvet-cakes/shared";

export type StaffProfile = {
  id: string;
  employmentType: EmploymentType;
  jobRoles: JobRole[];
  phone: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  updatedAt: string;
  homeVenue: { id: string; name: string };
  user: { id: string; name: string; email: string };
  hasPassword: boolean;
  onboardingDone: number;
};

export type InviteResult = {
  inviteLink: string;
  emailSent: boolean;
};
