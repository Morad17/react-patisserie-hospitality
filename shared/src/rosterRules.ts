import type { OnboardingItemKey } from "./onboarding.js";
import { hourlyRates, shiftHours } from "./roster.js";
import type { JobRole } from "./staff.js";

// Until the Compliance module adds real certificates, this onboarding item counts as food safety training
export const FOOD_SAFETY_ITEM: OnboardingItemKey = "FOOD_HANDLER_CERTIFICATE";

// The parts of a shift the rules need. Dates can be strings (client) or Dates (server).
export type RosterShift = {
  id: string;
  role: JobRole;
  startsAt: string | Date;
  endsAt: string | Date;
  unavailable?: boolean; // the person said they can't work this day
  user: { id: string; name: string; foodSafetyTrained: boolean };
};

export type RosterWarning = {
  kind: "DOUBLE_BOOKED" | "UNAVAILABLE" | "NO_BARISTA" | "NO_FOOD_SAFETY";
  date: string; // the Perth date, "YYYY-MM-DD"
  message: string;
  shiftIds: string[]; // the shifts involved; empty for a warning about a whole day
};

const PERTH_OFFSET_MS = 8 * 60 * 60 * 1000;

export function perthDateOf(value: string | Date) {
  return new Date(new Date(value).getTime() + PERTH_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}

const time = (value: string | Date) => new Date(value).getTime();

function groupBy<T>(items: T[], keyOf: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
}

export function findRosterWarnings(shifts: RosterShift[]): RosterWarning[] {
  const warnings: RosterWarning[] = [];

  // Double bookings: sort each person's shifts by start time, then look for overlaps
  for (const personShifts of groupBy(
    shifts,
    (shift) => shift.user.id,
  ).values()) {
    const sorted = [...personShifts].sort(
      (a, b) => time(a.startsAt) - time(b.startsAt),
    );

    sorted.forEach((first, index) => {
      for (const second of sorted.slice(index + 1)) {
        // Everything after this starts even later, so nothing else can overlap `first`
        if (time(second.startsAt) >= time(first.endsAt)) break;

        warnings.push({
          kind: "DOUBLE_BOOKED",
          date: perthDateOf(first.startsAt),
          message: `${first.user.name} is rostered on two shifts at the same time`,
          shiftIds: [first.id, second.id],
        });
      }
    });
  }

  // Rostered on a day they said they can't work
  for (const shift of shifts) {
    if (shift.unavailable) {
      warnings.push({
        kind: "UNAVAILABLE",
        date: perthDateOf(shift.startsAt),
        message: `${shift.user.name} said they're unavailable`,
        shiftIds: [shift.id],
      });
    }
  }

  // Cover rules: every day that has shifts needs a barista and someone food safety trained
  for (const [date, dayShifts] of groupBy(shifts, (shift) =>
    perthDateOf(shift.startsAt),
  )) {
    if (!dayShifts.some((shift) => shift.role === "BARISTA")) {
      warnings.push({
        kind: "NO_BARISTA",
        date,
        message: "No barista rostered",
        shiftIds: [],
      });
    }

    if (!dayShifts.some((shift) => shift.user.foodSafetyTrained)) {
      warnings.push({
        kind: "NO_FOOD_SAFETY",
        date,
        message: "No food safety trained staff rostered",
        shiftIds: [],
      });
    }
  }

  return warnings;
}

// Weekly hours and estimated wages per person, plus the venue total.
// An estimate only: it doesn't include weekend or public holiday penalty rates.
export function rosterTotals(shifts: RosterShift[]) {
  const people = new Map<
    string,
    { userId: string; name: string; hours: number; cost: number }
  >();

  for (const shift of shifts) {
    const hours = shiftHours(shift.startsAt, shift.endsAt);
    const person = people.get(shift.user.id) ?? {
      userId: shift.user.id,
      name: shift.user.name,
      hours: 0,
      cost: 0,
    };

    person.hours += hours;
    person.cost += hours * hourlyRates[shift.role];
    people.set(shift.user.id, person);
  }

  const list = [...people.values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  return {
    people: list,
    hours: list.reduce((total, person) => total + person.hours, 0),
    cost: list.reduce((total, person) => total + person.cost, 0),
  };
}
