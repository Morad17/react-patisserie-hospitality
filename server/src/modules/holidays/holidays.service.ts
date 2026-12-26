import { perthDateOf, weekRange } from "@velvet-cakes/shared";

export type Holiday = { date: string; name: string };

// The parts of Nager.Date's response we use
type NagerHoliday = {
  date: string; // "YYYY-MM-DD"
  localName: string;
  global: boolean; // true = every state
  counties: string[] | null; // e.g. ["AU-WA"]
};

// One request per year, kept for as long as the server runs
const cache = new Map<number, Promise<Holiday[]>>();

async function fetchYear(year: number): Promise<Holiday[]> {
  const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/AU`, {
    signal: AbortSignal.timeout(5000), // give up after 5 seconds rather than hang the roster
  });

  if (!response.ok) throw new Error(`Holiday API returned ${response.status}`);

  const holidays = (await response.json()) as NagerHoliday[];

  return holidays
    .filter((holiday) => holiday.global || holiday.counties?.includes("AU-WA"))
    .map((holiday) => ({ date: holiday.date, name: holiday.localName }));
}

function holidaysForYear(year: number) {
  let holidays = cache.get(year);

  if (!holidays) {
    holidays = fetchYear(year);
    cache.set(year, holidays);
    // Don't keep a failure: try again next time
    holidays.catch(() => cache.delete(year));
  }

  return holidays;
}

// WA public holidays in a Monday-to-Sunday week. Returns [] if the API can't be reached.
export async function holidaysInWeek(week: string): Promise<Holiday[]> {
  const lastDay = perthDateOf(new Date(weekRange(week).end.getTime() - 1));

  // A week can cross New Year, e.g. Mon 28 Dec to Sun 3 Jan
  const years = [...new Set([Number(week.slice(0, 4)), Number(lastDay.slice(0, 4))])];

  try {
    const lists = await Promise.all(years.map(holidaysForYear));
    return lists.flat().filter((holiday) => holiday.date >= week && holiday.date <= lastDay);
  } catch (error) {
    console.error("Couldn't load public holidays", error);
    return [];
  }
}

// For tests, so each one starts with an empty cache
export function clearHolidayCache() {
  cache.clear();
}
