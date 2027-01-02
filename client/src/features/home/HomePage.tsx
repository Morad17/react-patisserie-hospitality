import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { Spinner } from "../../components/Spinner";
import { api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import type { Dashboard } from "../dashboard/dashboardApi";
import { WeekTiles } from "../dashboard/WeekTiles";
import { currentWeek, formatDay } from "../roster/dates";
import { useActiveVenue } from "../venues/ActiveVenueContext";
import { VenueMap } from "../venues/VenueMap";
import { getVenueInfo, shortVenueName, venueImage } from "../venues/venueInfo";
import styles from "./HomePage.module.scss";

export function HomePage() {
  const { data: me } = useMe();
  const { active, setActiveId } = useActiveVenue();

  if (!me) return null;

  const info = active && getVenueInfo(active.venue.name);

  return (
    <div className={styles.page}>
      <div className={styles.list}>
        <h1 className={styles.title}>Hello, {me.name}</h1>
        <h2 className={styles.subtitle}>Your venues</h2>

        <ul className={styles.venues}>
          {me.memberships.map(({ role, venue }) => {
            const selected = venue.id === active?.venue.id;
            const venueInfo = getVenueInfo(venue.name);

            return (
              <li
                key={venue.id}
                className={styles.card}
                data-selected={selected || undefined}
                // Clicking anywhere on the card selects it; keyboard users use the button below
                onClick={() => setActiveId(venue.id)}
              >
                <VenuePhoto name={venue.name} />

                <div className={styles.body}>
                  <button
                    type="button"
                    className={styles.select}
                    aria-pressed={selected}
                    onClick={() => setActiveId(venue.id)}
                  >
                    {venue.name}
                  </button>
                  <p className={styles.meta}>
                    {venueInfo && `${venueInfo.type} · ${venueInfo.suburb}, WA · `}
                    <span className={styles.role}>{role.toLowerCase()}</span>
                  </p>

                </div>
              </li>
            );
          })}
        </ul>

        {active && active.role !== "STAFF" && (
          <VenueWeek venueId={active.venue.id} venueName={active.venue.name} />
        )}
      </div>

      {active && info && (
        <aside className={styles.mapPanel} aria-label="Venue location">
          <VenueMap lat={info.lat} lon={info.lon} label={shortVenueName(active.venue.name)} />
        </aside>
      )}
    </div>
  );
}

// This week's figures for the selected venue. The dashboard query is cached, so switching
// venues is instant after the first load.
function VenueWeek({ venueId, venueName }: { venueId: string; venueName: string }) {
  const week = currentWeek();
  const { data, isPending, error } = useQuery({
    queryKey: ["dashboard", week],
    queryFn: () => api<Dashboard>(`/dashboard?week=${week}`),
  });

  const figures = data?.venues.find((row) => row.venue.id === venueId)?.weeks.at(-1);

  return (
    <section className={styles.week} aria-labelledby="venue-week-heading">
      <h2 id="venue-week-heading" className={styles.subtitle}>
        {shortVenueName(venueName)}: week of {formatDay(week)}
      </h2>
      {isPending && <Spinner label="Loading this week..." />}
      {error && <p role="alert">{error.message}</p>}
      {figures && <WeekTiles figures={figures} />}
      <Link to="/dashboard" className={styles.more}>
        See the full dashboard
      </Link>
    </section>
  );
}

// The photo if there is one, otherwise a plain coloured panel, so a missing file never shows a broken image
function VenuePhoto({ name }: { name: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) return <div className={styles.photo} aria-hidden />;

  return (
    <img
      className={styles.photo}
      src={venueImage(name)}
      alt="" // decorative: the venue name is right beside it
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
