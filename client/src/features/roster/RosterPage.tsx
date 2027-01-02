import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  findRosterWarnings,
  jobRoleLabels,
  jobRoles,
  rosterTotals,
  weekSchema,
  type ShiftInput,
} from "@velvet-cakes/shared";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { BackButton, TitleRow } from "../../components/BackButton";
import { api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import type { StaffProfile } from "../staff/staffApi";
import {
  addDays,
  currentWeek,
  formatDay,
  perthTime,
  toPerthIso,
} from "./dates";
import styles from "./Roster.module.scss";
import type { Editing, Shift } from "./rosterApi";
import { RosterGrid } from "./RosterGrid";
import { ShiftDialog } from "./ShiftDialog";
import { SwapRequestsPanel } from "./SwapRequestsPanel";
import { Spinner } from "../../components/Spinner";

const hoursFormat = new Intl.NumberFormat("en-AU", {
  maximumFractionDigits: 2,
});
const moneyFormat = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
});

// The same shift, with the same times, on a different day
function movedTo(shift: Shift, date: string): ShiftInput {
  return {
    userId: shift.user.id,
    role: shift.role,
    startsAt: toPerthIso(date, perthTime(shift.startsAt)),
    endsAt: toPerthIso(date, perthTime(shift.endsAt)),
  };
}

export function RosterPage() {
  const { venueId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [editing, setEditing] = useState<Editing | null>(null);
  const queryClient = useQueryClient();
  const { data: me } = useMe();

  // Use the week in the URL if it's a valid Monday, otherwise this week
  const requested = weekSchema.safeParse(searchParams.get("week"));
  const week = requested.success ? requested.data : currentWeek();
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const rosterKey = ["roster", venueId, week];

  const venueName = me?.memberships.find(({ venue }) => venue.id === venueId)
    ?.venue.name;

  const roster = useQuery({
    queryKey: rosterKey,
    queryFn: () => api<Shift[]>(`/venues/${venueId}/roster?week=${week}`),
  });

  const staff = useQuery({
    queryKey: ["staff", venueId],
    queryFn: () => api<StaffProfile[]>(`/venues/${venueId}/staff`),
  });

  const holidays = useQuery({
    queryKey: ["holidays", week],
    queryFn: () => api<{ date: string; name: string }[]>(`/public-holidays?week=${week}`),
    staleTime: Infinity, // holidays don't change, so never refetch
  });

  const move = useMutation({
    mutationFn: ({ shift, date }: { shift: Shift; date: string }) =>
      api<Shift>(`/venues/${venueId}/shifts/${shift.id}`, {
        method: "PUT",
        body: movedTo(shift, date),
      }),

    // Move the card straight away, and remember the old roster in case the server says no
    onMutate: async ({ shift, date }) => {
      await queryClient.cancelQueries({ queryKey: rosterKey });
      const previous = queryClient.getQueryData<Shift[]>(rosterKey);
      const { startsAt, endsAt } = movedTo(shift, date);

      queryClient.setQueryData<Shift[]>(rosterKey, (list) =>
        list?.map((item) =>
          item.id === shift.id
            ? { ...item, startsAt, endsAt, publishedAt: null }
            : item,
        ),
      );

      return { previous };
    },

    onError: (_error, _variables, context) => {
      queryClient.setQueryData(rosterKey, context?.previous);
    },

    // Either way, fetch the real roster so the screen matches the database
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["roster", venueId] }),
  });

  const refreshRoster = () =>
    queryClient.invalidateQueries({ queryKey: ["roster", venueId] });

  const copyPrevious = useMutation({
    mutationFn: () =>
      api<{ copied: number; skipped: number }>(
        `/venues/${venueId}/roster/copy-previous`,
        {
          method: "POST",
          body: { week },
        },
      ),
    onSuccess: refreshRoster,
  });

  const publish = useMutation({
    mutationFn: () =>
      api<{ published: number }>(`/venues/${venueId}/roster/publish`, {
        method: "POST",
        body: { week },
      }),
    onSuccess: refreshRoster,
  });

  // Worked out from the shifts on every render, so they update the moment a shift changes
  const shifts = roster.data ?? [];
  const warnings = findRosterWarnings(shifts);
  const totals = rosterTotals(shifts);

  const draftCount = shifts.filter((shift) => !shift.publishedAt).length;

  function confirmPublish() {
    const warningText = warnings.length
      ? ` There ${warnings.length === 1 ? "is 1 warning" : `are ${warnings.length} warnings`} on this roster.`
      : "";

    if (
      window.confirm(
        `Publish ${draftCount} shifts? Staff will be notified.${warningText}`,
      )
    ) {
      publish.mutate();
    }
  }

  function goToWeek(nextWeek: string) {
    copyPrevious.reset();
    publish.reset();
    setSearchParams({ week: nextWeek });
  }

  if (roster.error) {
    return (
      <>
        <BackButton fallback="/" />
        <p role="alert">{roster.error.message}</p>
      </>
    );
  }

  return (
    <>
      <TitleRow>
        <BackButton fallback="/" />
        <h1 className={styles.title}>
          Roster{venueName ? `: ${venueName}` : ""}
        </h1>
      </TitleRow>

      <div className={styles.toolbar}>
        <button type="button" onClick={() => goToWeek(addDays(week, -7))}>
          ← Previous week
        </button>
        <h2 className={styles.weekLabel} aria-live="polite">
          Week of {formatDay(week)}
        </h2>
        <button type="button" onClick={() => goToWeek(addDays(week, 7))}>
          Next week →
        </button>
        {week !== currentWeek() && (
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => goToWeek(currentWeek())}
          >
            This week
          </button>
        )}
      </div>

      <div className={styles.publishBar}>
        <p role="status" className={styles.publishStatus}>
          {shifts.length === 0
            ? "No shifts this week yet."
            : draftCount > 0
              ? `${draftCount} unpublished ${draftCount === 1 ? "shift" : "shifts"}`
              : "All shifts published"}
        </p>

        {shifts.length === 0 && !roster.isPending && (
          <button
            type="button"
            onClick={() => copyPrevious.mutate()}
            disabled={copyPrevious.isPending}
          >
            {copyPrevious.isPending ? "Copying..." : "Copy last week"}
          </button>
        )}

        <button
          type="button"
          onClick={confirmPublish}
          disabled={draftCount === 0 || publish.isPending}
        >
          {publish.isPending ? "Publishing..." : "Publish"}
        </button>
      </div>

      {copyPrevious.data && (
        <p role="status" className={styles.note}>
          Copied {copyPrevious.data.copied} shifts from last week
          {copyPrevious.data.skipped > 0 &&
            `. Skipped ${copyPrevious.data.skipped} for staff who have left or changed roles`}
          .
        </p>
      )}
      {copyPrevious.data?.copied === 0 && copyPrevious.data.skipped === 0 && (
        <p className={styles.note}>Last week had no shifts to copy.</p>
      )}
      {publish.data && publish.data.published > 0 && (
        <p role="status" className={styles.note}>
          Published {publish.data.published} shifts. Staff have been notified.
        </p>
      )}
      {(copyPrevious.error ?? publish.error) && (
        <p role="alert" className={styles.moveError}>
          {(copyPrevious.error ?? publish.error)?.message}
        </p>
      )}

      <ul className={styles.legend} aria-label="Role colours">
        {jobRoles.map((role) => (
          <li key={role} className={styles.shift} data-role={role}>
            {jobRoleLabels[role]}
          </li>
        ))}
      </ul>

      <SwapRequestsPanel venueId={venueId} />

      {warnings.length > 0 && (
        <section className={styles.warnings} aria-labelledby="warnings-heading">
          <h2 id="warnings-heading">
            {warnings.length} {warnings.length === 1 ? "warning" : "warnings"}
          </h2>
          <ul>
            {warnings.map((warning) => (
              <li
                key={`${warning.kind}-${warning.date}-${warning.shiftIds.join("-")}`}
              >
                <strong>{formatDay(warning.date)}:</strong> {warning.message}
              </li>
            ))}
          </ul>
        </section>
      )}

      {move.isError && (
        <p role="alert" className={styles.moveError}>
          Couldn't move that shift: {move.error.message}
        </p>
      )}

      <p className={styles.note}>
        Drag a shift by its ⠿ handle to move it to another day. With a keyboard,
        focus the handle, press Space, use the arrow keys, then press Space
        again.
      </p>

      {roster.isPending ? (
        <Spinner label="Loading roster..." />
      ) : (
        <RosterGrid
          days={days}
          shifts={shifts}
          warnings={warnings}
          holidays={holidays.data ?? []}
          onEdit={setEditing}
          onMove={(shift, date) => move.mutate({ shift, date })}
        />
      )}

      {totals.people.length > 0 && (
        <section className={styles.totals} aria-labelledby="totals-heading">
          <h2 id="totals-heading">Hours and estimated wages</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">Staff member</th>
                <th scope="col">Hours</th>
                <th scope="col">Estimated wages</th>
              </tr>
            </thead>
            <tbody>
              {totals.people.map((person) => (
                <tr key={person.userId}>
                  <th scope="row">{person.name}</th>
                  <td>{hoursFormat.format(person.hours)}</td>
                  <td>{moneyFormat.format(person.cost)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td>{hoursFormat.format(totals.hours)}</td>
                <td>{moneyFormat.format(totals.cost)}</td>
              </tr>
            </tfoot>
          </table>
          <p className={styles.note}>
            Estimate based on each role's base hourly rate. Doesn't include
            penalty rates.
          </p>
        </section>
      )}

      {editing && staff.data && (
        <ShiftDialog
          venueId={venueId}
          staff={staff.data}
          editing={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
