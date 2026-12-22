import { employmentTypeLabels, jobRoleLabels } from "@velvet-cakes/shared";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ApiError, api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import { ContactDetailsForm } from "./ContactDetailsForm";
import styles from "./Staff.module.scss";
import { BackButton } from "../../components/BackButton";

import type { StaffProfile } from "./staffApi";

export function StaffProfilePage() {
  const { userId = "" } = useParams();
  const { data: me } = useMe();
  const isOwnProfile = me?.id === userId;

  const {
    data: profile,
    isPending,
    error,
  } = useQuery({
    queryKey: ["profile", userId],
    queryFn: () => api<StaffProfile>(`/staff/${userId}`),
  });

  if (isPending) return <p>Loading profile...</p>;

  if (error) {
    const noProfile =
      error instanceof ApiError && error.status === 404 && isOwnProfile;
    return (
      <>
        <BackButton />
        <p role="alert">
          {noProfile ? "You don't have a staff profile." : error.message}
        </p>
      </>
    );
  }

  return (
    <>
      <BackButton />
      <h1 className={styles.title}>{profile.user.name}</h1>
      <section className={styles.card} aria-labelledby="work-heading">
        <h2 id="work-heading">Work</h2>
        <dl className={styles.details}>
          <dt>Home venue</dt>
          <dd>{profile.homeVenue.name}</dd>
          <dt>Employment</dt>
          <dd>{employmentTypeLabels[profile.employmentType]}</dd>
          <dt>Trained as</dt>
          <dd>
            {profile.jobRoles.map((role) => jobRoleLabels[role]).join(", ")}
          </dd>
          <dt>Email</dt>
          <dd>{profile.user.email}</dd>
        </dl>
      </section>

      <section className={styles.card} aria-labelledby="contact-heading">
        <h2 id="contact-heading">Contact details</h2>
        {isOwnProfile ? (
          <ContactDetailsForm profile={profile} />
        ) : (
          <dl className={styles.details}>
            <dt>Phone</dt>
            <dd>{profile.phone ?? "Not set"}</dd>
            <dt>Emergency contact</dt>
            <dd>{profile.emergencyContactName ?? "Not set"}</dd>
            <dt>Emergency phone</dt>
            <dd>{profile.emergencyContactPhone ?? "Not set"}</dd>
          </dl>
        )}
      </section>
    </>
  );
}
