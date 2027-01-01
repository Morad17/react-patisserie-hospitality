import { useQuery } from "@tanstack/react-query";
import { weekSchema } from "@velvet-cakes/shared";
import { Link, useSearchParams } from "react-router";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BackButton } from "../../components/BackButton";
import { api } from "../../lib/api";
import { addDays, currentWeek, formatDay } from "../roster/dates";
import styles from "./Dashboard.module.scss";
import { Spinner } from "../../components/Spinner";

type WeekFigures = { week: string; hours: number; wageCost: number; sales: number; labourPercent: number };

type VenueDashboard = {
  venue: { id: string; name: string; type: "PATISSERIE" | "KIOSK" };
  weeks: WeekFigures[];
  compliance: { expired: number; expiring: number; noFoodSafety: number };
  today: { checksDone: number; checksTotal: number; temperaturesLogged: number; temperaturesOutOfRange: number };
  recruitment: { openRoles: number; activeApplicants: number };
};

type Dashboard = { week: string; weeks: string[]; venues: VenueDashboard[] };

// Colour follows the venue, so a venue keeps its colour however many venues you can see
const venueColours: Record<string, string> = {
  "Velvet & Cakes Belmont": "#257de0",
  "Velvet & Cakes Mount Lawley": "#f47230",
  "Velvet & Cakes Osborne Park": "#00b894",
  "Velvet & Cakes Subiaco": "#f2a600",
};

const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });
const shortName = (name: string) => name.replace("Velvet & Cakes ", "");
const shortDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = weekSchema.safeParse(searchParams.get("week"));
  const week = requested.success ? requested.data : currentWeek();

  const { data, isPending, error } = useQuery({
    queryKey: ["dashboard", week],
    queryFn: () => api<Dashboard>(`/dashboard?week=${week}`),
  });

  return (
    <>
      <BackButton fallback="/" />
      <div className={styles.heading}>
        <h1 className={styles.title}>Dashboard</h1>
        <a className={styles.export} href={`/api/dashboard/export.csv?week=${week}`} download>
          Export CSV
        </a>
      </div>

      <div className={styles.weekNav}>
        <button type="button" onClick={() => setSearchParams({ week: addDays(week, -7) })}>
          ← Previous week
        </button>
        <h2 aria-live="polite">Week of {formatDay(week)}</h2>
        <button type="button" onClick={() => setSearchParams({ week: addDays(week, 7) })}>
          Next week →
        </button>
        {week !== currentWeek() && (
          <button type="button" onClick={() => setSearchParams({})}>
            This week
          </button>
        )}
      </div>

      {isPending && <Spinner label="Loading dashboard..." />}
      {error && <p role="alert">{error.message}</p>}
      {data && <DashboardContent data={data} />}
    </>
  );
}

function DashboardContent({ data }: { data: Dashboard }) {
  const thisWeek = data.venues.map((row) => ({ venue: row.venue, figures: row.weeks.at(-1)! }));
  const totals = thisWeek.reduce(
    (sum, { figures }) => ({
      hours: sum.hours + figures.hours,
      wageCost: sum.wageCost + figures.wageCost,
      sales: sum.sales + figures.sales,
    }),
    { hours: 0, wageCost: 0, sales: 0 },
  );

  // Recharts wants one object per x value: { week, Subiaco: 4200, Belmont: 2100, ... }
  const chartRows = (measure: "wageCost" | "labourPercent") =>
    data.weeks.map((weekStart, index) => ({
      week: shortDate(weekStart),
      ...Object.fromEntries(data.venues.map((row) => [shortName(row.venue.name), row.weeks[index]![measure]])),
    }));

  const showLegend = data.venues.length > 1;

  return (
    <>
      <section aria-label="This week" className={styles.tiles}>
        <Tile label="Rostered hours" value={totals.hours.toFixed(1)} />
        <Tile label="Estimated wage cost" value={money.format(totals.wageCost)} />
        <Tile label="Mock sales (demo data)" value={money.format(totals.sales)} />
        <Tile
          label="Labour % of sales"
          value={totals.sales ? `${((totals.wageCost / totals.sales) * 100).toFixed(1)}%` : "-"}
        />
      </section>

      <div className={styles.charts}>
        <ChartCard title="Wage cost per week">
          <LineChart data={chartRows("wageCost")} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid vertical={false} stroke="#ece3de" />
            <XAxis dataKey="week" tick={{ fill: "#6b5860", fontSize: 12 }} />
            <YAxis
              tick={{ fill: "#6b5860", fontSize: 12 }}
              tickFormatter={(value: number) => `$${Math.round(value / 1000)}k`}
              width={48}
            />
            <Tooltip formatter={(value) => money.format(Number(value))} />
            {showLegend && <Legend />}
            {data.venues.map(({ venue }) => (
              <Line
                key={venue.id}
                dataKey={shortName(venue.name)}
                stroke={venueColours[venue.name] ?? "#257de0"}
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            ))}
          </LineChart>
        </ChartCard>

        <ChartCard title="Labour % of sales">
          <LineChart data={chartRows("labourPercent")} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid vertical={false} stroke="#ece3de" />
            <XAxis dataKey="week" tick={{ fill: "#6b5860", fontSize: 12 }} />
            <YAxis tick={{ fill: "#6b5860", fontSize: 12 }} tickFormatter={(value: number) => `${value}%`} width={48} />
            <Tooltip formatter={(value) => `${Number(value).toFixed(1)}%`} />
            {showLegend && <Legend />}
            {data.venues.map(({ venue }) => (
              <Line
                key={venue.id}
                dataKey={shortName(venue.name)}
                stroke={venueColours[venue.name] ?? "#257de0"}
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            ))}
          </LineChart>
        </ChartCard>
      </div>

      {/* The same numbers as a table, for screen readers and anyone who prefers figures */}
      <h2 className={styles.sectionTitle}>Week of {formatDay(data.week)} by venue</h2>
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Venue</th>
              <th scope="col">Hours</th>
              <th scope="col">Wage cost</th>
              <th scope="col">Mock sales</th>
              <th scope="col">Labour %</th>
            </tr>
          </thead>
          <tbody>
            {thisWeek.map(({ venue, figures }) => (
              <tr key={venue.id}>
                <th scope="row">
                  <span className={styles.swatch} style={{ background: venueColours[venue.name] }} aria-hidden />
                  <Link to={`/venues/${venue.id}/roster?week=${data.week}`}>{shortName(venue.name)}</Link>
                </th>
                <td>{figures.hours.toFixed(1)}</td>
                <td>{money.format(figures.wageCost)}</td>
                <td>{money.format(figures.sales)}</td>
                <td>{figures.labourPercent.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className={styles.sectionTitle}>Compliance, today&apos;s checks and recruitment</h2>
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Venue</th>
              <th scope="col">Certificates</th>
              <th scope="col">No food safety cert</th>
              <th scope="col">Checks today</th>
              <th scope="col">Temperatures today</th>
              <th scope="col">Recruitment</th>
            </tr>
          </thead>
          <tbody>
            {data.venues.map(({ venue, compliance, today, recruitment }) => (
              <tr key={venue.id}>
                <th scope="row">{shortName(venue.name)}</th>
                <td>
                  <Link to={`/venues/${venue.id}/compliance`}>
                    {compliance.expired} expired, {compliance.expiring} expiring
                  </Link>
                </td>
                <td>{compliance.noFoodSafety}</td>
                <td>
                  <Link to={`/venues/${venue.id}/checks`}>
                    {today.checksDone} / {today.checksTotal}
                  </Link>
                </td>
                <td>
                  {today.temperaturesLogged} logged
                  {today.temperaturesOutOfRange > 0 && (
                    <strong className={styles.warning}>, {today.temperaturesOutOfRange} out of range</strong>
                  )}
                </td>
                <td>
                  <Link to={`/venues/${venue.id}/recruitment`}>
                    {recruitment.openRoles} open, {recruitment.activeApplicants} applicants
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.tile}>
      <span className={styles.tileLabel}>{label}</span>
      <span className={styles.tileValue}>{value}</span>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactElement }) {
  return (
    <figure className={styles.chartCard}>
      <figcaption>{title} (last 8 weeks)</figcaption>
      <div className={styles.chart}>
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
