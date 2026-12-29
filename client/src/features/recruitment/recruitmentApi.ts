import type { ApplicationStage, EmploymentType, JobRole } from "@velvet-cakes/shared";

export type PublicJob = {
  id: string;
  role: JobRole;
  employmentType: EmploymentType;
  description: string;
  venue: { name: string; suburb?: string };
};

export type Opening = {
  id: string;
  role: JobRole;
  employmentType: EmploymentType;
  description: string;
  isOpen: boolean;
  createdAt: string;
  activeApplicants: number;
};

export type Application = {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string | null;
  stage: ApplicationStage;
  createdAt: string;
  cvFileName: string | null;
  hiredUserId: string | null;
  opening: { id: string; role: JobRole; employmentType: EmploymentType };
};

export type MoveResult = {
  application: Application;
  hired?: { userId: string; inviteLink: string; emailSent: boolean };
};
