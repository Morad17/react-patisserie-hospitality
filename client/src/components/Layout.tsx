import { useQueryClient } from "@tanstack/react-query";
import { NavLink, Outlet } from "react-router";
import { useMe } from "../features/auth/useMe";
import { useNotifications } from "../features/notifications/useNotifications";
import { authClient } from "../lib/authClient";
import styles from "./Layout.module.scss";

export function Layout() {
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const { data: notifications = [] } = useNotifications();
  const unread = notifications.filter(
    (notification) => !notification.readAt,
  ).length;

  async function logOut() {
    const result = await authClient.signOut();
    if (result.error) return;

    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== "me",
    });
    queryClient.setQueryData(["me"], null);
  }

  if (!me) return null;

  // Only admins and managers have a dashboard; the server checks this too
  const canSeeDashboard = me.memberships.some(({ role }) => role !== "STAFF");

  return (
    <>
      <header className={styles.header}>
        <NavLink to="/" className={styles.brand}>
          Velvet &amp; Cakes Hub
        </NavLink>

        <nav aria-label="Main" className={styles.nav}>
          <NavLink to="/" end>
            Home
          </NavLink>
          {canSeeDashboard && <NavLink to="/dashboard">Dashboard</NavLink>}
          <NavLink to="/my-shifts">My shifts</NavLink>
          <NavLink to="/allergens">Allergens</NavLink>
          <NavLink to={`/staff/${me.id}`}>My profile</NavLink>
          <NavLink to="/notifications">
            Notifications
            {unread > 0 && (
              <span className={styles.badge} aria-label={`${unread} unread`}>
                {unread}
              </span>
            )}
          </NavLink>
          <button type="button" onClick={() => void logOut()}>
            Log out
          </button>
        </nav>
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>
    </>
  );
}
