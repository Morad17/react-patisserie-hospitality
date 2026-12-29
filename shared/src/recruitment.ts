import { z } from "zod";
import { employmentTypes, jobRoles } from "./staff.js";

// The board's columns, in order. REJECTED sits outside the board.
export const pipelineStages = ["APPLIED", "TRIAL_SHIFT", "OFFER", "HIRED"] as const;
export const applicationStages = [...pipelineStages, "REJECTED"] as const;
export type ApplicationStage = (typeof applicationStages)[number];

export const applicationStageLabels: Record<ApplicationStage, string> = {
  APPLIED: "Applied",
  TRIAL_SHIFT: "Trial shift",
  OFFER: "Offer",
  HIRED: "Hired",
  REJECTED: "Rejected",
};

export const openingSchema = z.object({
  role: z.enum(jobRoles, { error: "Choose a role" }),
  employmentType: z.enum(employmentTypes, { error: "Choose an employment type" }),
  description: z
    .string()
    .trim()
    .min(20, "Write a short description (at least 20 characters)")
    .max(1000, "Keep it under 1000 characters"),
});

export type OpeningInput = z.infer<typeof openingSchema>;

export const openingStatusSchema = z.object({
  isOpen: z.boolean(),
});

// Sent as form fields alongside the CV file, so everything arrives as text
export const applicationSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9 +()-]{8,20}$/, "Enter a valid phone number"),
  message: z.string().trim().max(1000, "Keep it under 1000 characters").optional(),
  // A "honeypot": hidden from people, so only bots fill it in
  website: z.string().optional(),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;

export const stageUpdateSchema = z.object({
  stage: z.enum(applicationStages),
});

export const CV_MAX_BYTES = 5 * 1024 * 1024;

export const cvMimeTypes = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
