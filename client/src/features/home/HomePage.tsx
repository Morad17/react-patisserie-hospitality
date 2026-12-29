import { Link } from "react-router";
import { useMe } from "../auth/useMe";
import styles from "./HomePage.module.scss";

export function HomePage() {
  const { data: me } = useMe();

  if (!me) return null;

  return (
    <>
      <h1 className={styles.title}>Hello, {me.name}</h1>

      <h2>Your venues</h2>
      <ul className={styles.venues}>
        {me.memberships.map(({ role, venue }) => (
          <li key={venue.id}>
            <div>
              <strong>{venue.name}</strong>
              <span className={styles.role}>{role.toLowerCase()}</span>
            </div>
            <div className={styles.links}>
              <Link to={`/venues/${venue.id}/checks`}>Daily checks</Link>
              {role !== "STAFF" && (
                <>
                  <Link to={`/venues/${venue.id}/roster`}>Roster</Link>
                  <Link to={`/venues/${venue.id}/staff`}>View staff</Link>
                  <Link to={`/venues/${venue.id}/compliance`}>Compliance</Link>
                  <Link to={`/venues/${venue.id}/recruitment`}>Recruitment</Link>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
