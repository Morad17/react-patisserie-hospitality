import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { jobRoleLabels, type JobRole } from "@velvet-cakes/shared";
import { api } from "../../lib/api";
import { formatDay, perthDate, perthTime } from "./dates";
import styles from "./Roster.module.scss";

type SwapRequest = {
  id: string;
  note: string | null;
  requester: { name: string };
  target: { name: string };
  shift: { id: string; role: JobRole; startsAt: string; endsAt: string };
};

// Every waiting swap request at this venue, whichever week the roster is showing
export function SwapRequestsPanel({ venueId }: { venueId: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["swap-requests", venueId];

  const { data: requests = [] } = useQuery({
    queryKey,
    queryFn: () => api<SwapRequest[]>(`/venues/${venueId}/swap-requests`),
  });

  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      api(`/venues/${venueId}/swap-requests/${id}/decision`, { method: "POST", body: { approve } }),
    onSuccess: async () => {
      // An approval moves a shift, so refresh the roster as well as this list
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ["roster", venueId] }),
      ]);
    },
  });

  if (requests.length === 0) return null;

  return (
    <section className={styles.swaps} aria-labelledby="swaps-heading">
      <h2 id="swaps-heading">Swap requests</h2>

      <ul>
        {requests.map((request) => (
          <li key={request.id}>
            <div>
              <p>
                <strong>{request.requester.name}</strong> wants <strong>{request.target.name}</strong>{" "}
                to take their shift
              </p>
              <p className={styles.note}>
                {formatDay(perthDate(request.shift.startsAt))}, {perthTime(request.shift.startsAt)}–
                {perthTime(request.shift.endsAt)}, {jobRoleLabels[request.shift.role]}
                {request.note && ` · "${request.note}"`}
              </p>
            </div>

            <div className={styles.swapButtons}>
              <button
                type="button"
                onClick={() => decide.mutate({ id: request.id, approve: false })}
                disabled={decide.isPending}
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => decide.mutate({ id: request.id, approve: true })}
                disabled={decide.isPending}
              >
                Approve
              </button>
            </div>
          </li>
        ))}
      </ul>

      {decide.isError && (
        <p role="alert" className={styles.moveError}>
          {decide.error.message}
        </p>
      )}
    </section>
  );
}
