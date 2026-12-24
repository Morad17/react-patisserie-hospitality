// All roster dates are "YYYY-MM-DD" strings in Perth time (UTC+8 all year, no daylight saving).
const PERTH_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// The Perth date of a moment, e.g. a shift starting 2027-03-01T23:00Z is "2027-03-02"
export function perthDate(value: string | Date) {
  return new Date(new Date(value).getTime() + PERTH_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}

// The Perth time of a moment as "HH:mm"
export function perthTime(value: string | Date) {
  return new Date(new Date(value).getTime() + PERTH_OFFSET_MS)
    .toISOString()
    .slice(11, 16);
}

export function addDays(date: string, days: number) {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

export function mondayOf(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday, 1 = Monday...
  return addDays(date, -((day + 6) % 7));
}

export function currentWeek() {
  return mondayOf(perthDate(new Date()));
}

// "2027-03-01" + "07:00" -> "2027-03-01T07:00:00+08:00", which the API accepts
export function toPerthIso(date: string, time: string) {
  return `${date}T${time}:00+08:00`;
}

const dayFormat = new Intl.DateTimeFormat("en-AU", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function formatDay(date: string) {
  return dayFormat.format(new Date(`${date}T00:00:00Z`));
}
