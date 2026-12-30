import { z } from "zod";
import { jobRoles, type JobRole } from "./staff.js";

// One hourly rate per job role, in dollars. Used for the estimated wage cost.
export const hourlyRates: Record<JobRole, number> = {
  PASTRY_CHEF: 34,
  BAKER: 31,
  BARISTA: 29,
  FRONT_OF_HOUSE: 28,
  STORE_MANAGER: 38,
};

const MAX_SHIFT_HOURS = 12;

// A week is named by its Monday, e.g. "2027-03-01"
export const weekSchema = z.iso
  .date()
  .refine(
    (date) => new Date(`${date}T00:00:00Z`).getUTCDay() === 1,
    "Weeks start on a Monday",
  );

export const shiftSchema = z
  .object({
    userId: z.string().min(1, "Choose a staff member"),
    role: z.enum(jobRoles),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
  })
  .refine((shift) => new Date(shift.endsAt) > new Date(shift.startsAt), {
    message: "The shift must end after it starts",
    path: ["endsAt"],
  })
  .refine(
    (shift) =>
      new Date(shift.endsAt).getTime() - new Date(shift.startsAt).getTime() <=
      MAX_SHIFT_HOURS * 60 * 60 * 1000,
    {
      message: `Shifts can be at most ${MAX_SHIFT_HOURS} hours`,
      path: ["endsAt"],
    },
  );

export type ShiftInput = z.infer<typeof shiftSchema>;

// Perth is UTC+8 all year (no daylight saving), so a Perth week is easy to turn into UTC times
export function weekRange(week: string) {
  const start = new Date(`${week}T00:00:00+08:00`);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { start, end };
}

export function shiftHours(startsAt: string | Date, endsAt: string | Date) {
  return (
    (new Date(endsAt).getTime() - new Date(startsAt).getTime()) /
    (60 * 60 * 1000)
  );
}

export const weekBodySchema = z.object({ week: weekSchema });

// "2027-03-01" + 3 days -> "2027-03-04". Works on plain dates, so there are no timezone surprises.
export function addDaysToDate(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

// The Monday of the week a date falls in, e.g. Thursday "2027-03-04" -> "2027-03-01"
export function weekOf(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDaysToDate(date, -((day + 6) % 7));
}
