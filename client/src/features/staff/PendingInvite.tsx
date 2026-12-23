import { useMutation } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { InviteLinkPanel } from "./InviteLinkPanel";
import styles from "./Staff.module.scss";
import type { InviteResult, StaffProfile } from "./staffApi";

// Shown to managers on the profile of someone who hasn't set a password yet.
export function PendingInvite({ profile }: { profile: StaffProfile }) {
  const createLink = useMutation({
    mutationFn: () =>
      api<InviteResult>(`/staff/${profile.user.id}/invite`, { method: "POST" }),
  });

  if (createLink.isSuccess) {
    return (
      <InviteLinkPanel
        name={profile.user.name}
        link={createLink.data.inviteLink}
        emailSent={createLink.data.emailSent}
      />
    );
  }

  return (
    <>
      <p>
        {profile.user.name} hasn't set a password yet, so they can't log in. If
        they've lost their invite link, create a new one. The old link will stop
        working.
      </p>
      {createLink.isError && (
        <p role="alert" className={styles.error}>
          {createLink.error.message}
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          onClick={() => createLink.mutate()}
          disabled={createLink.isPending}
        >
          {createLink.isPending ? "Creating..." : "Create new invite link"}
        </button>
      </div>
    </>
  );
}
