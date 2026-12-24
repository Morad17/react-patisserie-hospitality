import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { jobRoleLabels, jobRoles, type ShiftInput } from "@velvet-cakes/shared";
import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { api } from "../../lib/api";
import formStyles from "../staff/Staff.module.scss";
import type { StaffProfile } from "../staff/staffApi";
import { perthDate, perthTime, toPerthIso } from "./dates";
import styles from "./Roster.module.scss";
import type { Editing, Shift } from "./rosterApi";
import z from "zod";

// The form uses a date and two times, which is easier to fill in than two full timestamps.
// On submit they're turned into the API's ShiftInput.
const formSchema = z
  .object({
    userId: z.string().min(1, "Choose a staff member"),
    role: z.enum(jobRoles, { error: "Choose a role" }),
    date: z.iso.date({ error: "Choose a date" }),
    start: z.string().regex(/^\d{2}:\d{2}$/, "Choose a start time"),
    end: z.string().regex(/^\d{2}:\d{2}$/, "Choose an end time"),
  })
  .refine((values) => values.end > values.start, {
    message: "The shift must end after it starts",
    path: ["end"],
  });

type FormValues = z.infer<typeof formSchema>;

type Props = {
  venueId: string;
  staff: StaffProfile[];
  editing: Editing;
  onClose: () => void;
};

export function ShiftDialog({ venueId, staff, editing, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const queryClient = useQueryClient();
  const shift = "shift" in editing ? editing.shift : null;

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: shift
      ? {
          userId: shift.user.id,
          role: shift.role,
          date: perthDate(shift.startsAt),
          start: perthTime(shift.startsAt),
          end: perthTime(shift.endsAt),
        }
      : {
          userId: "",
          date: "date" in editing ? editing.date : "",
          start: "07:00",
          end: "15:00",
        },
  });

  // Open as a modal when the component appears. The check stops React's
  // development double-run from opening it twice.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // Only offer the roles the chosen person is trained for
  const userId = useWatch({ control, name: "userId" });
  const person = staff.find((profile) => profile.user.id === userId);
  const roleOptions = person?.jobRoles ?? [];

  useEffect(() => {
    const role = getValues("role");
    if (person && (!role || !person.jobRoles.includes(role))) {
      setValue("role", person.jobRoles[0]);
    }
  }, [person, getValues, setValue]);

  // Refetch every week of this venue's roster, in case the shift moved to a different week
  const refreshRoster = () =>
    queryClient.invalidateQueries({ queryKey: ["roster", venueId] });

  const save = useMutation({
    mutationFn: (values: FormValues) => {
      const body: ShiftInput = {
        userId: values.userId,
        role: values.role,
        startsAt: toPerthIso(values.date, values.start),
        endsAt: toPerthIso(values.date, values.end),
      };

      return shift
        ? api<Shift>(`/venues/${venueId}/shifts/${shift.id}`, {
            method: "PUT",
            body,
          })
        : api<Shift>(`/venues/${venueId}/shifts`, { method: "POST", body });
    },
    onSuccess: async () => {
      await refreshRoster();
      dialogRef.current?.close();
    },
  });

  const remove = useMutation({
    mutationFn: () =>
      api<void>(`/venues/${venueId}/shifts/${shift?.id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await refreshRoster();
      dialogRef.current?.close();
    },
  });

  const error = save.error ?? remove.error;
  const busy = save.isPending || remove.isPending;
  const sortedStaff = [...staff].sort((a, b) =>
    a.user.name.localeCompare(b.user.name),
  );

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      onClose={onClose}
      aria-labelledby="shift-dialog-title"
    >
      <h2 id="shift-dialog-title">{shift ? "Edit shift" : "Add shift"}</h2>

      <form
        className={formStyles.form}
        onSubmit={handleSubmit((values) => save.mutate(values))}
        noValidate
      >
        <div className={formStyles.field}>
          <label htmlFor="shift-user">Staff member</label>
          <select
            id="shift-user"
            {...register("userId")}
            aria-invalid={errors.userId ? true : undefined}
          >
            <option value="">Choose...</option>
            {sortedStaff.map((profile) => (
              <option key={profile.user.id} value={profile.user.id}>
                {profile.user.name}
              </option>
            ))}
          </select>
          {errors.userId && (
            <p className={formStyles.error}>{errors.userId.message}</p>
          )}
        </div>

        <div className={formStyles.field}>
          <label htmlFor="shift-role">Role</label>
          <select id="shift-role" {...register("role")} disabled={!person}>
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {jobRoleLabels[role]}
              </option>
            ))}
          </select>
          {errors.role && (
            <p className={formStyles.error}>{errors.role.message}</p>
          )}
        </div>

        <div className={formStyles.field}>
          <label htmlFor="shift-date">Date</label>
          <input id="shift-date" type="date" {...register("date")} />
          {errors.date && (
            <p className={formStyles.error}>{errors.date.message}</p>
          )}
        </div>

        <div className={styles.times}>
          <div className={formStyles.field}>
            <label htmlFor="shift-start">Starts</label>
            <input
              id="shift-start"
              type="time"
              step={900}
              {...register("start")}
            />
            {errors.start && (
              <p className={formStyles.error}>{errors.start.message}</p>
            )}
          </div>

          <div className={formStyles.field}>
            <label htmlFor="shift-end">Ends</label>
            <input
              id="shift-end"
              type="time"
              step={900}
              {...register("end")}
              aria-invalid={errors.end ? true : undefined}
            />
            {errors.end && (
              <p className={formStyles.error}>{errors.end.message}</p>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className={formStyles.error}>
            {error.message}
          </p>
        )}

        <div className={styles.dialogActions}>
          {shift && (
            <button
              type="button"
              className={styles.deleteButton}
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Delete ${shift.user.name}'s shift?`))
                  remove.mutate();
              }}
            >
              Delete
            </button>
          )}
          <button
            type="button"
            className={styles.linkButton}
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" disabled={busy}>
            {save.isPending ? "Saving..." : "Save shift"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
