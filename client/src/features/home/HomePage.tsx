import {
  CalendarDays,
  ClipboardCheck,
  ShieldCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useMe } from "../auth/useMe";
import styles from "./HomePage.module.scss";

// "Velvet & Cakes Mount Lawley" -> "/images/venues/mount-lawley.jpg"
// Drop photos with these names into client/public/images/venues/
function venueImage(name: string) {
  const slug = name.replace("Velvet & Cakes ", "").toLowerCase().replace(/\s+/g, "-");
  return `/images/venues/${slug}.jpg`;
}

export function HomePage() {
  const { data: me } = useMe();

  if (!me) return null;

  return (
    <>
      <h1 className={styles.title}>Hello, {me.name}</h1>

      <h2>Your venues</h2>
      <ul className={styles.venues}>
        {me.memberships.map(({ role, venue }) => (
          <li key={venue.id} className={styles.card}>
            <VenuePhoto name={venue.name} />

            <div className={styles.body}>
              <div className={styles.heading}>
                <strong>{venue.name}</strong>
                <span className={styles.role}>{role.toLowerCase()}</span>
              </div>

              <div className={styles.links}>
                <IconLink to={`/venues/${venue.id}/checks`} icon={ClipboardCheck} label="Daily checks" />
                {role !== "STAFF" && (
                  <>
                    <IconLink to={`/venues/${venue.id}/roster`} icon={CalendarDays} label="Roster" />
                    <IconLink to={`/venues/${venue.id}/staff`} icon={Users} label="View staff" />
                    <IconLink to={`/venues/${venue.id}/compliance`} icon={ShieldCheck} label="Compliance" />
                    <IconLink to={`/venues/${venue.id}/recruitment`} icon={UserPlus} label="Recruitment" />
                  </>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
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
      alt="" // decorative: the venue name is right below it
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

// The icon is decorative (aria-hidden), so screen readers just read the link text
function IconLink({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <Link to={to}>
      <Icon size={18} aria-hidden />
      {label}
    </Link>
  );
}
