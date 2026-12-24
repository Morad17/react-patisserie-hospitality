import { useQuery } from "@tanstack/react-query";
import {
  findRosterWarnings,
  jobRoleLabels,
  jobRoles,
  rosterTotals,
  weekSchema,
} from "@velvet-cakes/shared";
import { useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { BackButton } from "../../components/BackButton";
import { api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import type { StaffProfile } from "../staff/staffApi";
import { addDays, currentWeek, formatDay, perthDate, perthTime } from "./dates";
import styles from "./Roster.module.scss";
import type { Editing, Shift } from "./rosterApi";
import { ShiftDialog } from "./ShiftDialog";

const hoursFormat = new Intl.NumberFormat("en-AU", {
  maximumFractionDigits: 2,
});
const moneyFormat = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
});

export function RosterPage() {
  const { venueId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [editing, setEditing] = useState<Editing | null>(null);
  const { data: me } = useMe();

  // Use the week in the URL if it's a valid Monday, otherwise this week
  const requested = weekSchema.safeParse(searchParams.get("week"));
  const week = requested.success ? requested.data : currentWeek();
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));

  const venueName = me?.memberships.find(({ venue }) => venue.id === venueId)
    ?.venue.name;

  const roster = useQuery({
    queryKey: ["roster", venueId, week],
    queryFn: () => api<Shift[]>(`/venues/${venueId}/roster?week=${week}`),
  });

  const staff = useQuery({
    queryKey: ["staff", venueId],
    queryFn: () => api<StaffProfile[]>(`/venues/${venueId}/staff`),
  });

  // Worked out from the shifts on every render, so they update the moment a shift changes
  const shifts = roster.data ?? [];
  const warnings = findRosterWarnings(shifts);
  const totals = rosterTotals(shifts);
  const doubleBooked = new Set(warnings.flatMap((warning) => warning.shiftIds));

  function goToWeek(nextWeek: string) {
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
      <BackButton fallback="/" />
      <h1 className={styles.title}>
        Roster{venueName ? `: ${venueName}` : ""}
      </h1>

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

      <ul className={styles.legend} aria-label="Role colours">
        {jobRoles.map((role) => (
          <li key={role} className={styles.shift} data-role={role}>
            {jobRoleLabels[role]}
          </li>
        ))}
      </ul>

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

      {roster.isPending ? (
        <p>Loading roster...</p>
      ) : (
        <div className={styles.gridWrapper}>
          <div className={styles.grid}>
            {days.map((date) => {
              const dayShifts = roster.data.filter(
                (shift) => perthDate(shift.startsAt) === date,
              );

              return (
                <section
                  key={date}
                  className={styles.day}
                  aria-labelledby={`day-${date}`}
                >
                  <h3 id={`day-${date}`}>{formatDay(date)}</h3>
                  {warnings
                    .filter(
                      (warning) =>
                        warning.date === date && warning.shiftIds.length === 0,
                    )
                    .map((warning) => (
                      <p key={warning.kind} className={styles.dayWarning}>
                        ⚠ {warning.message}
                      </p>
                    ))}
                  <ul className={styles.shifts}>
                    {dayShifts.map((shift) => (
                      <li key={shift.id}>
                        <button
                          type="button"
                          className={styles.shift}
                          data-role={shift.role}
                          data-warning={doubleBooked.has(shift.id) || undefined}
                          onClick={() => setEditing({ shift })}
                        >
                          <strong>{shift.user.name}</strong>
                          <span>
                            {perthTime(shift.startsAt)}–
                            {perthTime(shift.endsAt)}
                          </span>
                          <span>{jobRoleLabels[shift.role]}</span>
                          {doubleBooked.has(shift.id) && (
                            <span className={styles.shiftWarning}>
                              ⚠ Double booked
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    className={styles.addShift}
                    onClick={() => setEditing({ date })}
                    aria-label={`Add shift on ${formatDay(date)}`}
                  >
                    + Add shift
                  </button>
                </section>
              );
            })}
          </div>
        </div>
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
