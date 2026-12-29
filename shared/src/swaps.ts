import { z } from "zod";

export const swapRequestSchema = z.object({
  shiftId: z.string().min(1),
  targetUserId: z.string().min(1, "Choose who you'd like to swap with"),
  note: z.string().trim().max(200, "Keep it under 200 characters").optional(),
});

export type SwapRequestInput = z.infer<typeof swapRequestSchema>;

export const swapDecisionSchema = z.object({
  approve: z.boolean(),
});
