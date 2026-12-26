import { z } from "zod";

export const unavailabilitySchema = z.object({
  date: z.iso.date({ error: "Choose a date" }),
  reason: z.string().trim().max(200, "Keep it under 200 characters").optional(),
});

export type UnavailabilityInput = z.infer<typeof unavailabilitySchema>;
