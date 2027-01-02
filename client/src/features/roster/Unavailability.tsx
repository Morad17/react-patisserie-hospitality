import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  unavailabilitySchema,
  type UnavailabilityInput,
} from "@velvet-cakes/shared";
import { useForm } from "react-hook-form";
import { api } from "../../lib/api";
import formStyles from "../staff/Staff.module.scss";
import { formatDay, perthDate } from "./dates";
import styles from "./MyShifts.module.scss";

type DayOff = { id: string; date: string; reason: string | null };

// Managers write the roster themselves, so they get a reminder instead of a warning
export function Unavailability({ isManager = false }: { isManager?: boolean }) {
  const queryClient = useQueryClient();
  const queryKey = ["unavailability"];
  const today = perthDate(new Date());

  const { data: days = [], error } = useQuery({
    queryKey,
    queryFn: () => api<DayOff[]>("/me/unavailability"),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UnavailabilityInput>({
    resolver: zodResolver(unavailabilitySchema),
    defaultValues: { date: "", reason: "" },
  });

  const add = useMutation({
    mutationFn: (input: UnavailabilityInput) =>
      api<DayOff>("/me/unavailability", { method: "POST", body: input }),
    onSuccess: async () => {
      reset();
      await queryClient.invalidateQueries({ queryKey });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      api<void>(`/me/unavailability/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  return (
    <section
      className={styles.unavailability}
      aria-labelledby="unavailability-heading"
    >
      <h2 id="unavailability-heading">Days I can't work</h2>
      <p className={styles.summary}>
        {isManager
          ? "Change your schedule on the roster to keep these days free."
          : "Your manager will see a warning if you're rostered on these days."}
      </p>

      {error && <p role="alert">{error.message}</p>}

      {days.length > 0 && (
        <ul className={styles.daysOff}>
          {days.map((day) => (
            <li key={day.id}>
              <span>
                <strong>{formatDay(day.date)}</strong>
                {day.reason && (
                  <span className={styles.venue}> · {day.reason}</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => remove.mutate(day.id)}
                disabled={remove.isPending}
                aria-label={`Remove ${formatDay(day.date)}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className={formStyles.form}
        onSubmit={handleSubmit((input) => add.mutate(input))}
        noValidate
      >
        <div className={formStyles.field}>
          <label htmlFor="dayoff-date">Date</label>
          <input
            id="dayoff-date"
            type="date"
            min={today}
            {...register("date")}
            aria-invalid={errors.date ? true : undefined}
          />
          {errors.date && (
            <p className={formStyles.error}>{errors.date.message}</p>
          )}
        </div>

        <div className={formStyles.field}>
          <label htmlFor="dayoff-reason">Reason (optional)</label>
          <input id="dayoff-reason" {...register("reason")} />
          {errors.reason && (
            <p className={formStyles.error}>{errors.reason.message}</p>
          )}
        </div>

        {add.isError && (
          <p role="alert" className={formStyles.error}>
            {add.error.message}
          </p>
        )}

        <button type="submit" disabled={add.isPending}>
          {add.isPending ? "Adding..." : "Add day"}
        </button>
      </form>
    </section>
  );
}
