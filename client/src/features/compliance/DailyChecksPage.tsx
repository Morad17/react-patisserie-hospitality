import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  checklistKindLabels,
  perthDateOf,
  temperatureLogSchema,
  temperatureUnit,
  temperatureUnits,
  type ChecklistKind,
  type TemperatureLogInput,
} from "@velvet-cakes/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useParams } from "react-router";
import { BackButton, TitleRow } from "../../components/BackButton";
import { api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import formStyles from "../staff/Staff.module.scss";
import styles from "./Compliance.module.scss";
import { formatDate, type DailyChecks } from "./complianceApi";
import { Spinner } from "../../components/Spinner";

const timeFormat = new Intl.DateTimeFormat("en-AU", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Australia/Perth",
});

// Anyone at the venue: today's checklists and temperature readings, or an earlier day's record
export function DailyChecksPage() {
  const { venueId = "" } = useParams();
  const { data: me } = useMe();
  const venueName = me?.memberships.find(({ venue }) => venue.id === venueId)?.venue.name;

  const today = perthDateOf(new Date());
  const [date, setDate] = useState(today);
  const isToday = date === today;
  const queryKey = ["checks", venueId, date];
  const queryClient = useQueryClient();

  const { data: checks, isPending, error } = useQuery({
    queryKey,
    queryFn: () => api<DailyChecks>(`/venues/${venueId}/checks?date=${date}`),
  });

  // Every change returns the whole day, so the cache is replaced with the server's version
  const toggle = useMutation({
    mutationFn: ({ kind, item, done }: { kind: ChecklistKind; item: string; done: boolean }) =>
      api<DailyChecks>(`/venues/${venueId}/checks/${kind}/${item}`, { method: "PUT", body: { done } }),
    onSuccess: (updated) => queryClient.setQueryData(queryKey, updated),
  });

  return (
    <>
      <TitleRow>
        <BackButton fallback="/" />
        <h1 className={styles.title}>Daily checks{venueName ? `: ${venueName}` : ""}</h1>
      </TitleRow>

      <div className={styles.dateBar}>
        <label htmlFor="checks-date">Day</label>
        <input
          id="checks-date"
          type="date"
          value={date}
          max={today}
          onChange={(event) => setDate(event.target.value || today)}
        />
        {!isToday && (
          <button type="button" onClick={() => setDate(today)}>
            Back to today
          </button>
        )}
      </div>

      {!isToday && (
        <p className={styles.muted}>
          Showing the record for {formatDate(date)}. Past days can't be changed.
        </p>
      )}

      {isPending && <Spinner label="Loading checks..." />}
      {error && <p role="alert">{error.message}</p>}

      {checks && (
        <>
          <section className={styles.card} aria-labelledby="temperatures-heading">
            <h2 id="temperatures-heading">Temperatures</h2>
            {isToday && (
              <TemperatureForm
                venueId={venueId}
                onLogged={(updated) => queryClient.setQueryData(queryKey, updated)}
              />
            )}

            {checks.temperatures.length === 0 ? (
              <p className={styles.muted}>No readings recorded.</p>
            ) : (
              <ul className={styles.readings}>
                {checks.temperatures.map((log) => (
                  <li key={log.id} data-in-range={log.inRange}>
                    <strong>
                      {temperatureUnit(log.unit).label}: {log.reading}°C
                    </strong>
                    <span className={styles.readingStatus}>
                      {log.inRange
                        ? "OK"
                        : `⚠ Out of range (must be ${temperatureUnit(log.unit).max}°C or colder)`}
                    </span>
                    <span className={styles.muted}>
                      {timeFormat.format(new Date(log.recordedAt))}
                      {log.recordedBy && ` by ${log.recordedBy}`}
                      {log.note && ` · ${log.note}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {checks.checklists.map((list) => {
            const done = list.items.filter((item) => item.done).length;

            return (
              <section key={list.kind} className={styles.card} aria-labelledby={`list-${list.kind}`}>
                <h2 id={`list-${list.kind}`}>
                  {checklistKindLabels[list.kind]}{" "}
                  <span className={styles.muted}>
                    ({done} of {list.items.length})
                  </span>
                </h2>

                <ul className={styles.checklist}>
                  {list.items.map((item) => (
                    <li key={item.key}>
                      <label>
                        <input
                          type="checkbox"
                          checked={item.done}
                          disabled={!isToday || toggle.isPending}
                          onChange={(event) =>
                            toggle.mutate({ kind: list.kind, item: item.key, done: event.target.checked })
                          }
                        />
                        {item.label}
                      </label>
                      {item.done && item.completedAt && (
                        <span className={styles.muted}>
                          {timeFormat.format(new Date(item.completedAt))}
                          {item.completedBy && ` by ${item.completedBy}`}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          {toggle.isError && (
            <p role="alert" className={formStyles.error}>
              {toggle.error.message}
            </p>
          )}
        </>
      )}
    </>
  );
}

type TemperatureFormProps = {
  venueId: string;
  onLogged: (updated: DailyChecks) => void;
};

function TemperatureForm({ venueId, onLogged }: TemperatureFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TemperatureLogInput>({
    resolver: zodResolver(temperatureLogSchema),
    defaultValues: { unit: "DISPLAY_CABINET", note: "" },
  });

  const log = useMutation({
    mutationFn: (input: TemperatureLogInput) =>
      api<DailyChecks>(`/venues/${venueId}/temperatures`, { method: "POST", body: input }),
    onSuccess: (updated, input) => {
      onLogged(updated);
      reset({ unit: input.unit, note: "" }); // keep the same fridge selected for the next reading
    },
  });

  return (
    <form
      className={`${formStyles.form} ${styles.temperatureForm}`}
      onSubmit={handleSubmit((input) => log.mutate(input))}
      noValidate
    >
      <div className={formStyles.field}>
        <label htmlFor="temp-unit">Fridge or freezer</label>
        <select id="temp-unit" {...register("unit")}>
          {temperatureUnits.map((unit) => (
            <option key={unit.key} value={unit.key}>
              {unit.label} (≤ {unit.max}°C)
            </option>
          ))}
        </select>
      </div>

      <div className={formStyles.field}>
        <label htmlFor="temp-reading">Reading (°C)</label>
        <input
          id="temp-reading"
          type="number"
          step="0.1"
          inputMode="decimal"
          {...register("reading", { valueAsNumber: true })}
          aria-invalid={errors.reading ? true : undefined}
        />
        {errors.reading && <p className={formStyles.error}>{errors.reading.message}</p>}
      </div>

      <div className={formStyles.field}>
        <label htmlFor="temp-note">Note (optional)</label>
        <input id="temp-note" {...register("note")} />
      </div>

      {log.isError && (
        <p role="alert" className={formStyles.error}>
          {log.error.message}
        </p>
      )}

      <button type="submit" disabled={log.isPending}>
        {log.isPending ? "Saving..." : "Record reading"}
      </button>
    </form>
  );
}
