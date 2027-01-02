import { employmentTypeLabels, jobRoleLabels } from "@velvet-cakes/shared";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ApiError, api } from "../../lib/api";
import { canManageVenue, useMe } from "../auth/useMe";
import { PendingInvite } from "./PendingInvite";
import { WorkDetailsForm } from "./WorkDetailsForm";
import { ContactDetailsForm } from "./ContactDetailsForm";
import styles from "./Staff.module.scss";
import { BackButton, TitleRow } from "../../components/BackButton";
import { OnboardingChecklist } from "./OnboardingChecklist";
import { CertificatesSection } from "../compliance/CertificatesSection";

import type { StaffProfile } from "./staffApi";
import { Spinner } from "../../components/Spinner";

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

  if (isPending) return <Spinner label="Loading profile..." />;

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

  // Managers edit work details; staff can only view their own
  const canEdit = !isOwnProfile && canManageVenue(me, profile.homeVenue.id);

  return (
    <>
      <TitleRow>
        <BackButton />
        <h1 className={styles.title}>{profile.user.name}</h1>
      </TitleRow>
      {!profile.hasPassword && canEdit && (
        <section className={styles.card} aria-labelledby="invite-heading">
          <h2 id="invite-heading">Invite pending</h2>
          <PendingInvite profile={profile} />
        </section>
      )}

      <section className={styles.card} aria-labelledby="work-heading">
        <h2 id="work-heading">Work</h2>
        <dl className={styles.details}>
          <dt>Home venue</dt>
          <dd>{profile.homeVenue.name}</dd>
          <dt>Email</dt>
          <dd>{profile.user.email}</dd>
          {!canEdit && (
            <>
              <dt>Employment</dt>
              <dd>{employmentTypeLabels[profile.employmentType]}</dd>
              <dt>Trained as</dt>
              <dd>
                {profile.jobRoles.map((role) => jobRoleLabels[role]).join(", ")}
              </dd>
            </>
          )}
        </dl>
        {canEdit && <WorkDetailsForm profile={profile} />}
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

      <section className={styles.card} aria-labelledby="certificates-heading">
        <h2 id="certificates-heading">Certificates</h2>
        <CertificatesSection userId={profile.user.id} canEdit={canEdit} />
      </section>

      <section className={styles.card} aria-labelledby="onboarding-heading">
        <h2 id="onboarding-heading">Onboarding</h2>
        <OnboardingChecklist profile={profile} canEdit={canEdit} />
      </section>
    </>
  );
}
