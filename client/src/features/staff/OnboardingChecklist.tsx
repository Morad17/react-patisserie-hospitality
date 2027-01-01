import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { OnboardingItemKey } from "@velvet-cakes/shared";
import { api } from "../../lib/api";
import styles from "./Staff.module.scss";
import type { StaffProfile } from "./staffApi";
import { Spinner } from "../../components/Spinner";

type ChecklistItem = {
  key: OnboardingItemKey;
  label: string;
  done: boolean;
  completedAt: string | null;
  completedBy: string | null;
};

const dateFormat = new Intl.DateTimeFormat("en-AU", { dateStyle: "medium" });

type Props = {
  profile: StaffProfile;
  canEdit: boolean;
};

export function OnboardingChecklist({ profile, canEdit }: Props) {
  const queryClient = useQueryClient();
  const queryKey = ["onboarding", profile.user.id];

  const {
    data: items,
    isPending,
    error,
  } = useQuery({
    queryKey,
    queryFn: () => api<ChecklistItem[]>(`/staff/${profile.user.id}/onboarding`),
  });

  const toggle = useMutation({
    mutationFn: ({ key, done }: { key: OnboardingItemKey; done: boolean }) =>
      api<ChecklistItem[]>(`/staff/${profile.user.id}/onboarding/${key}`, {
        method: "PUT",
        body: { done },
      }),

    // Show the tick straight away instead of waiting for the server ("optimistic update")
    onMutate: async ({ key, done }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ChecklistItem[]>(queryKey);

      queryClient.setQueryData<ChecklistItem[]>(queryKey, (list) =>
        list?.map((item) => (item.key === key ? { ...item, done } : item)),
      );

      return { previous };
    },

    // If the server says no, put the checklist back how it was
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(queryKey, context?.previous);
    },

    onSuccess: (updated) => {
      queryClient.setQueryData(queryKey, updated);

      // Keep the "3 of 7" in the staff list up to date
      const doneCount = updated.filter((item) => item.done).length;
      queryClient.setQueryData<StaffProfile[]>(
        ["staff", profile.homeVenue.id],
        (list) =>
          list?.map((person) =>
            person.user.id === profile.user.id
              ? { ...person, onboardingDone: doneCount }
              : person,
          ),
      );
    },
  });

  if (isPending) return <Spinner label="Loading checklist..." />;
  if (error) return <p role="alert">{error.message}</p>;

  const doneCount = items.filter((item) => item.done).length;

  return (
    <>
      <div className={styles.progress}>
        <progress
          id="onboarding-progress"
          max={items.length}
          value={doneCount}
        />
        <label htmlFor="onboarding-progress">
          {doneCount} of {items.length} complete
        </label>
      </div>

      <ul className={styles.checklist}>
        {items.map((item) => (
          <li key={item.key}>
            {canEdit ? (
              <label>
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={(event) =>
                    toggle.mutate({ key: item.key, done: event.target.checked })
                  }
                />
                {item.label}
              </label>
            ) : (
              <span>
                <span
                  aria-hidden="true"
                  className={item.done ? styles.tick : styles.cross}
                >
                  {item.done ? "✓" : "○"}
                </span>{" "}
                {item.label}
                <span className={styles.srOnly}>
                  {item.done ? " (done)" : " (not done)"}
                </span>
              </span>
            )}

            {item.done && item.completedAt && (
              <span className={styles.completed}>
                {dateFormat.format(new Date(item.completedAt))}
                {item.completedBy ? ` by ${item.completedBy}` : ""}
              </span>
            )}
          </li>
        ))}
      </ul>

      {toggle.isError && (
        <p role="alert" className={styles.error}>
          {toggle.error.message}
        </p>
      )}
    </>
  );
}
