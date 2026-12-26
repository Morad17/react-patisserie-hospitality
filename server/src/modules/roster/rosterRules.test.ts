import {
  findRosterWarnings,
  rosterTotals,
  type RosterShift,
} from "@velvet-cakes/shared";
import { describe, expect, it } from "vitest";

const trained = { id: "sam", name: "Sam", foodSafetyTrained: true };
const untrained = { id: "jo", name: "Jo", foodSafetyTrained: false };

// A Monday shift in Perth, e.g. at("07:00", "15:00")
function shift(
  id: string,
  user: RosterShift["user"],
  role: RosterShift["role"],
  start: string,
  end: string,
) {
  return {
    id,
    role,
    user,
    startsAt: `2027-03-01T${start}:00+08:00`,
    endsAt: `2027-03-01T${end}:00+08:00`,
  } satisfies RosterShift;
}

describe("roster warnings", () => {
  it("warns when someone is rostered on a day they can't work", () => {
    const warnings = findRosterWarnings([
      {
        ...shift("a", trained, "BARISTA", "07:00", "15:00"),
        unavailable: true,
      },
    ]);
    expect(warnings).toEqual([
      expect.objectContaining({ kind: "UNAVAILABLE", shiftIds: ["a"] }),
    ]);
  });

  it("is happy with a trained barista", () => {
    expect(
      findRosterWarnings([shift("a", trained, "BARISTA", "07:00", "15:00")]),
    ).toEqual([]);
  });

  it("spots a double booking", () => {
    const warnings = findRosterWarnings([
      shift("a", trained, "BARISTA", "07:00", "15:00"),
      shift("b", trained, "BARISTA", "12:00", "18:00"),
    ]);

    expect(warnings).toEqual([
      expect.objectContaining({ kind: "DOUBLE_BOOKED", shiftIds: ["a", "b"] }),
    ]);
  });

  it("allows back-to-back shifts", () => {
    const warnings = findRosterWarnings([
      shift("a", trained, "BARISTA", "07:00", "12:00"),
      shift("b", trained, "BARISTA", "12:00", "18:00"),
    ]);

    expect(warnings).toEqual([]);
  });

  it("warns when nobody is on as barista", () => {
    const warnings = findRosterWarnings([
      shift("a", trained, "PASTRY_CHEF", "07:00", "15:00"),
    ]);
    expect(warnings.map((warning) => warning.kind)).toEqual(["NO_BARISTA"]);
  });

  it("warns when nobody is food safety trained", () => {
    const warnings = findRosterWarnings([
      shift("a", untrained, "BARISTA", "07:00", "15:00"),
    ]);
    expect(warnings.map((warning) => warning.kind)).toEqual(["NO_FOOD_SAFETY"]);
  });
});

describe("roster totals", () => {
  it("adds up hours and wages using each shift's role rate", () => {
    const totals = rosterTotals([
      shift("a", trained, "BARISTA", "07:00", "15:00"), // 8h x $29
      shift("b", untrained, "PASTRY_CHEF", "06:00", "10:00"), // 4h x $34
    ]);

    expect(totals.hours).toBe(12);
    expect(totals.cost).toBe(8 * 29 + 4 * 34);
    expect(totals.people.map((person) => person.name)).toEqual(["Jo", "Sam"]);
  });
});
