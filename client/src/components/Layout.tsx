import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  House,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserPlus,
  UserRound,
  Users,
  Wheat,
  type LucideIcon,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { NavLink, Outlet, useMatch } from "react-router";
import { useMe } from "../features/auth/useMe";
import { useNotifications } from "../features/notifications/useNotifications";
import { ActiveVenueContext } from "../features/venues/ActiveVenueContext";
import { shortVenueName } from "../features/venues/venueInfo";
import { authClient } from "../lib/authClient";
import styles from "./Layout.module.scss";

const STORAGE_KEY = "activeVenueId";

export function Layout() {
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const { data: notifications = [] } = useNotifications();
  const unread = notifications.filter((notification) => !notification.readAt).length;

  // The picked venue is remembered across reloads. On a venue page (/venues/:id/...) the
  // venue in the URL wins, so the sidebar always matches the page you're on.
  const [storedId, setStoredId] = useState(() => localStorage.getItem(STORAGE_KEY));
  const venueRoute = useMatch("/venues/:venueId/*");
  const activeId = venueRoute?.params.venueId ?? storedId;

  function setActiveId(venueId: string) {
    localStorage.setItem(STORAGE_KEY, venueId);
    setStoredId(venueId);
  }

  async function logOut() {
    const result = await authClient.signOut();
    if (result.error) return;

    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "me" });
    queryClient.setQueryData(["me"], null);
  }

  if (!me) return null;

  const active = me.memberships.find(({ venue }) => venue.id === activeId) ?? me.memberships[0];
  const isManagerAnywhere = me.memberships.some(({ role }) => role !== "STAFF");
  const canManageActive = active !== undefined && active.role !== "STAFF";

  return (
    <ActiveVenueContext.Provider value={{ active, setActiveId }}>
      <div className={styles.shell}>
        <aside className={styles.sidebar}>
          <NavLink to="/" className={styles.brand}>
            <span className={styles.logo} aria-hidden>
              V&amp;C
            </span>
            <span className={styles.text}>Velvet &amp; Cakes Hub</span>
          </NavLink>

          {active && (
            <nav aria-label={`${active.venue.name} links`} className={styles.nav}>
              <p className={styles.section}>{shortVenueName(active.venue.name)}</p>
              <SideLink to={`/venues/${active.venue.id}/checks`} icon={ClipboardCheck}>
                Daily checks
              </SideLink>
              {canManageActive && (
                <>
                  <SideLink to={`/venues/${active.venue.id}/roster`} icon={CalendarDays}>
                    Roster
                  </SideLink>
                  <SideLink to={`/venues/${active.venue.id}/staff`} icon={Users}>
                    Staff
                  </SideLink>
                  <SideLink to={`/venues/${active.venue.id}/compliance`} icon={ShieldCheck}>
                    Compliance
                  </SideLink>
                  <SideLink to={`/venues/${active.venue.id}/recruitment`} icon={UserPlus}>
                    Recruitment
                  </SideLink>
                </>
              )}
            </nav>
          )}

          <div className={styles.account}>
            <button type="button" className={styles.logOut} onClick={() => void logOut()}>
              <LogOut size={18} aria-hidden />
              <span className={styles.text}>Log out</span>
            </button>
          </div>
        </aside>

        <div className={styles.content}>
          <header className={styles.topbar}>
            <nav aria-label="Main" className={styles.topnav}>
              <SideLink to="/" icon={House} end>
                Home
              </SideLink>
              {isManagerAnywhere && (
                <SideLink to="/dashboard" icon={LayoutDashboard}>
                  Dashboard
                </SideLink>
              )}
              <SideLink to="/my-shifts" icon={CalendarClock}>
                My shifts
              </SideLink>
              <SideLink to="/allergens" icon={Wheat}>
                Allergens
              </SideLink>
              <SideLink to={`/staff/${me.id}`} icon={UserRound}>
                My profile
              </SideLink>
              {/* Icon only, so the accessible name comes from aria-label */}
              <NavLink
                to="/notifications"
                className={styles.bell}
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              >
                <Bell size={20} aria-hidden />
                {unread > 0 && (
                  <span className={styles.badge} aria-hidden>
                    {unread}
                  </span>
                )}
              </NavLink>
            </nav>
          </header>

          <main className={styles.main}>
            <Outlet />
          </main>
        </div>
      </div>
    </ActiveVenueContext.Provider>
  );
}

function SideLink({
  to,
  icon: Icon,
  end,
  children,
}: {
  to: string;
  icon: LucideIcon;
  end?: boolean;
  children: ReactNode;
}) {
  return (
    <NavLink to={to} end={end}>
      <Icon size={18} aria-hidden />
      {/* In the sidebar this text is faded out until you hover, but screen readers always read it */}
      <span className={styles.text}>{children}</span>
    </NavLink>
  );
}
