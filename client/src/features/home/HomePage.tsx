import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "../../lib/authClient";
import { useMe } from "../auth/useMe";
import styles from "./HomePage.module.scss";

export function HomePage() {
  const queryClient = useQueryClient();
  const { data: me } = useMe();

  async function logOut() {
    const result = await authClient.signOut();
    if (!result.error) queryClient.setQueryData(["me"], null);
  }

  if (!me) return null;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Hello, {me.name}</h1>
        <button type="button" onClick={() => void logOut()}>
          Log out
        </button>
      </header>

      <h2>Your venues</h2>
      <ul className={styles.venues}>
        {me.memberships.map(({ role, venue }) => (
          <li key={venue.id}>
            <strong>{venue.name}</strong>
            <span>{role.toLowerCase()}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
