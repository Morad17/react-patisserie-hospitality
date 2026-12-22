import { z } from "zod";

export const employmentTypes = ["CASUAL", "PART_TIME", "FULL_TIME"] as const;
export const jobRoles = [
  "PASTRY_CHEF",
  "BAKER",
  "BARISTA",
  "FRONT_OF_HOUSE",
  "STORE_MANAGER",
] as const;

export type EmploymentType = (typeof employmentTypes)[number];
export type JobRole = (typeof jobRoles)[number];

const phoneNumber = z
  .string()
  .trim()
  .regex(/^[0-9 +()-]{8,20}$/, "Enter a valid phone number");

export const contactDetailsSchema = z.object({
  phone: phoneNumber,
  emergencyContactName: z.string().trim().min(1, "Enter a name").max(100),
  emergencyContactPhone: phoneNumber,
});

export type ContactDetails = z.infer<typeof contactDetailsSchema>;

export const employmentTypeLabels: Record<EmploymentType, string> = {
  CASUAL: "Casual",
  PART_TIME: "Part-time",
  FULL_TIME: "Full-time",
};

export const jobRoleLabels: Record<JobRole, string> = {
  PASTRY_CHEF: "Pastry Chef",
  BAKER: "Baker",
  BARISTA: "Barista",
  FRONT_OF_HOUSE: "Front of House",
  STORE_MANAGER: "Store Manager",
};
