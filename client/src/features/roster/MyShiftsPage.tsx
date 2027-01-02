import { useQuery } from "@tanstack/react-query";
import { jobRoleLabels, shiftHours, type JobRole } from "@velvet-cakes/shared";
import { api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import { addDays, formatDay, perthDate, perthTime } from "./dates";
import { SwapRequest } from "./SwapRequest";
import { Unavailability } from "./Unavailability";
import styles from "./MyShifts.module.scss";
import { Spinner } from "../../components/Spinner";

type MyShift = {
  id: string;
  role: JobRole;
  startsAt: string;
  endsAt: string;
  venue: { id: string; name: string };
  swapRequests: { id: string; target: { name: string } }[];
};

const hoursFormat = new Intl.NumberFormat("en-AU", {
  maximumFractionDigits: 2,
});

export function MyShiftsPage() {
  const { data: me } = useMe();
  // Managers build the roster, so they change their own shifts there instead of asking to swap
  const isManager = me?.memberships.some(({ role }) => role !== "STAFF") ?? false;

  const {
    data: shifts,
    isPending,
    error,
  } = useQuery({
    queryKey: ["my-shifts"],
    queryFn: () => api<MyShift[]>("/me/shifts"),
  });

  if (isPending) return <Spinner label="Loading your shifts..." />;
  if (error) return <p role="alert">{error.message}</p>;

  const today = perthDate(new Date());
  const tomorrow = addDays(today, 1);
  const dayLabel = (date: string) =>
    date === today ? "Today" : date === tomorrow ? "Tomorrow" : formatDay(date);

  // Group the shifts by Perth date, keeping them in order
  const days = new Map<string, MyShift[]>();
  for (const shift of shifts) {
    const date = perthDate(shift.startsAt);
    days.set(date, [...(days.get(date) ?? []), shift]);
  }

  const totalHours = shifts.reduce(
    (total, shift) => total + shiftHours(shift.startsAt, shift.endsAt),
    0,
  );

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>My shifts</h1>

      {shifts.length === 0 ? (
        <p className={styles.empty}>
          You have no published shifts in the next four weeks.{" "}
          {isManager
            ? "Add yourself to the roster to change your schedule."
            : "You'll get a notification when your manager publishes the roster."}
        </p>
      ) : (
        <>
          <p className={styles.summary}>
            {shifts.length} {shifts.length === 1 ? "shift" : "shifts"} ·{" "}
            {hoursFormat.format(totalHours)} hours in the next four weeks
          </p>

          {[...days].map(([date, dayShifts]) => (
            <section
              key={date}
              className={styles.day}
              aria-labelledby={`my-day-${date}`}
            >
              <h2
                id={`my-day-${date}`}
                data-today={date === today || undefined}
              >
                {dayLabel(date)}
              </h2>

              <ul>
                {dayShifts.map((shift) => (
                  <li
                    key={shift.id}
                    className={styles.shift}
                    data-role={shift.role}
                  >
                    <p className={styles.time}>
                      {perthTime(shift.startsAt)}–{perthTime(shift.endsAt)}
                      <span className={styles.hours}>
                        {hoursFormat.format(
                          shiftHours(shift.startsAt, shift.endsAt),
                        )}{" "}
                        hrs
                      </span>
                    </p>
                    <p>{jobRoleLabels[shift.role]}</p>
                    <p className={styles.venue}>{shift.venue.name}</p>
                    {!isManager && <SwapRequest shiftId={shift.id} pending={shift.swapRequests[0]} />}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      <Unavailability isManager={isManager} />
    </div>
  );
}
