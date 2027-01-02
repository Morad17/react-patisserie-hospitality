import {
  employmentTypeLabels,
  jobRoleLabels,
  onboardingItems,
} from "@velvet-cakes/shared";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { BackButton, TitleRow } from "../../components/BackButton";
import { api } from "../../lib/api";
import { canManageVenue, useMe } from "../auth/useMe";
import styles from "./Staff.module.scss";
import type { StaffProfile } from "./staffApi";
import { Spinner } from "../../components/Spinner";

export function StaffListPage() {
  const { venueId = "" } = useParams();
  const { data: me } = useMe();
  const venueName = me?.memberships.find(
    (membership) => membership.venue.id === venueId,
  )?.venue.name;

  const {
    data: staff,
    isPending,
    error,
  } = useQuery({
    queryKey: ["staff", venueId],
    queryFn: () => api<StaffProfile[]>(`/venues/${venueId}/staff`),
  });

  if (isPending) return <Spinner label="Loading staff..." />;

  if (error) {
    return (
      <>
        <BackButton />
        <p role="alert">{error.message}</p>
      </>
    );
  }

  return (
    <>
      <div className={styles.titleRow}>
        <TitleRow>
          <BackButton />
          <h1 className={styles.title}>{venueName ?? "Venue"} staff</h1>
        </TitleRow>
        {canManageVenue(me, venueId) && (
          <Link
            to={`/venues/${venueId}/staff/new`}
            className={styles.primaryLink}
          >
            Add staff
          </Link>
        )}
      </div>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Trained as</th>
              <th scope="col">Employment</th>
              <th scope="col">Phone</th>
              <th scope="col">Onboarding</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((person) => (
              <tr key={person.id}>
                <td>
                  <Link to={`/staff/${person.user.id}`}>
                    {person.user.name}
                  </Link>
                  {!person.hasPassword && (
                    <span className={styles.pending}>Invite pending</span>
                  )}
                </td>
                <td>
                  {person.jobRoles
                    .map((role) => jobRoleLabels[role])
                    .join(", ")}
                </td>
                <td>{employmentTypeLabels[person.employmentType]}</td>
                <td>{person.phone ?? "Not set"}</td>
                <td>
                  {person.onboardingDone === onboardingItems.length
                    ? "Complete"
                    : `${person.onboardingDone} of ${onboardingItems.length}`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
