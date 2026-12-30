import {
  FOOD_SAFETY_CERTIFICATES,
  addDaysToDate,
  certificateStatus,
  checklistItems,
  hourlyRates,
  perthDateOf,
  shiftHours,
  weekOf,
  weekRange,
} from "@velvet-cakes/shared";
import { prisma } from "../../db.js";

export const DASHBOARD_WEEKS = 8;

const CHECKLIST_ITEM_COUNT = Object.values(checklistItems).flat().length;
const round1 = (value: number) => Math.round(value * 10) / 10;

// Admins see every venue; managers see the venues they manage
async function visibleVenues(userId: string) {
  const memberships = await prisma.venueMember.findMany({
    where: { userId, role: { in: ["ADMIN", "MANAGER"] } },
    select: { role: true, venueId: true },
  });

  const isAdmin = memberships.some((membership) => membership.role === "ADMIN");

  return prisma.venue.findMany({
    where: isAdmin ? {} : { id: { in: memberships.map((membership) => membership.venueId) } },
    select: { id: true, name: true, type: true },
    orderBy: { name: "asc" },
  });
}

// There's no point-of-sale system in this prototype, so sales are made up, but the same
// venue and week always give the same number. Patisseries take more than kiosks.
function mockSales(venueId: string, type: "PATISSERIE" | "KIOSK", week: string) {
  // FNV-1a hash, then a final mix so one changed digit in the date moves the result a lot
  let hash = 2166136261;
  for (const character of venueId + week) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  hash = (hash ^ (hash >>> 13)) >>> 0;

  const base = type === "PATISSERIE" ? 13000 : 9000;
  const wobble = 0.85 + ((hash % 1000) / 1000) * 0.3; // 85% to 115%
  return Math.round((base * wobble) / 10) * 10;
}

// The last 8 weeks (ending with `week`) for each venue, plus today's compliance and recruitment
export async function getDashboard(userId: string, week: string) {
  const venues = await visibleVenues(userId);
  const venueIds = venues.map((venue) => venue.id);
  const weeks = Array.from({ length: DASHBOARD_WEEKS }, (_, index) =>
    addDaysToDate(week, (index - (DASHBOARD_WEEKS - 1)) * 7),
  );
  const today = perthDateOf(new Date());

  // Five queries in parallel for every venue at once, rather than five per venue
  const [shifts, profiles, ticks, temperatures, openings] = await Promise.all([
    prisma.shift.findMany({
      where: {
        venueId: { in: venueIds },
        startsAt: { gte: weekRange(weeks[0]!).start, lt: weekRange(week).end },
      },
      select: { venueId: true, role: true, startsAt: true, endsAt: true },
    }),
    prisma.staffProfile.findMany({
      where: { homeVenueId: { in: venueIds } },
      select: { homeVenueId: true, certificates: { select: { type: true, expiresOn: true } } },
    }),
    prisma.checklistTick.groupBy({
      by: ["venueId"],
      where: { venueId: { in: venueIds }, date: today },
      _count: { _all: true },
    }),
    prisma.temperatureLog.findMany({
      where: { venueId: { in: venueIds }, date: today },
      select: { venueId: true, inRange: true },
    }),
    prisma.jobOpening.findMany({
      where: { venueId: { in: venueIds }, isOpen: true },
      select: {
        venueId: true,
        _count: {
          select: { applications: { where: { stage: { in: ["APPLIED", "TRIAL_SHIFT", "OFFER"] } } } },
        },
      },
    }),
  ]);

  return {
    week,
    weeks,
    venues: venues.map((venue) => {
      const venueShifts = shifts.filter((shift) => shift.venueId === venue.id);

      const history = weeks.map((weekStart) => {
        const inWeek = venueShifts.filter((shift) => weekOf(perthDateOf(shift.startsAt)) === weekStart);
        const hours = inWeek.reduce((total, shift) => total + shiftHours(shift.startsAt, shift.endsAt), 0);
        const wageCost = inWeek.reduce(
          (total, shift) => total + shiftHours(shift.startsAt, shift.endsAt) * hourlyRates[shift.role],
          0,
        );
        const sales = mockSales(venue.id, venue.type, weekStart);

        return {
          week: weekStart,
          hours: round1(hours),
          wageCost: Math.round(wageCost),
          sales,
          labourPercent: round1((wageCost / sales) * 100),
        };
      });

      const staff = profiles.filter((profile) => profile.homeVenueId === venue.id);
      const certificates = staff.flatMap((profile) => profile.certificates);
      const statuses = certificates.map((certificate) => certificateStatus(certificate.expiresOn, today));
      const venueTemperatures = temperatures.filter((log) => log.venueId === venue.id);
      const venueOpenings = openings.filter((opening) => opening.venueId === venue.id);

      return {
        venue,
        weeks: history,
        compliance: {
          expired: statuses.filter((status) => status === "EXPIRED").length,
          expiring: statuses.filter((status) => status === "EXPIRING").length,
          // Staff with no Food Handler or Food Safety Supervisor certificate that's valid today
          noFoodSafety: staff.filter(
            (profile) =>
              !profile.certificates.some(
                (certificate) =>
                  FOOD_SAFETY_CERTIFICATES.includes(certificate.type) && certificate.expiresOn >= today,
              ),
          ).length,
        },
        today: {
          checksDone: ticks.find((row) => row.venueId === venue.id)?._count._all ?? 0,
          checksTotal: CHECKLIST_ITEM_COUNT,
          temperaturesLogged: venueTemperatures.length,
          temperaturesOutOfRange: venueTemperatures.filter((log) => !log.inRange).length,
        },
        recruitment: {
          openRoles: venueOpenings.length,
          activeApplicants: venueOpenings.reduce((total, opening) => total + opening._count.applications, 0),
        },
      };
    }),
  };
}

type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

// Quotes a CSV value when it needs it, doubling any quotes inside
function csvValue(value: string | number) {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// One row per venue per week, ready to open in Excel
export function toCsv(dashboard: Dashboard) {
  const header = ["Venue", "Week starting", "Rostered hours", "Estimated wage cost ($)", "Mock sales ($)", "Labour %"];

  const rows = dashboard.venues.flatMap(({ venue, weeks }) =>
    weeks.map((week) => [venue.name, week.week, week.hours, week.wageCost, week.sales, week.labourPercent]),
  );

  return [header, ...rows].map((row) => row.map(csvValue).join(",")).join("\r\n");
}
