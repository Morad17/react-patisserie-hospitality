import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  contactDetailsSchema,
  type ContactDetails,
} from "@velvet-cakes/shared";
import { useForm } from "react-hook-form";
import { ApiError, api } from "../../lib/api";
import styles from "./Staff.module.scss";
import type { StaffProfile } from "./staffApi";

const fieldNames = [
  "phone",
  "emergencyContactName",
  "emergencyContactPhone",
] as const;

export function ContactDetailsForm({ profile }: { profile: StaffProfile }) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<ContactDetails>({
    resolver: zodResolver(contactDetailsSchema),
    defaultValues: {
      phone: profile.phone ?? "",
      emergencyContactName: profile.emergencyContactName ?? "",
      emergencyContactPhone: profile.emergencyContactPhone ?? "",
    },
  });

  const save = useMutation({
    mutationFn: (details: ContactDetails) =>
      api<StaffProfile>("/me/contact-details", {
        method: "PATCH",
        body: details,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["profile", updated.user.id], updated);
      reset({
        phone: updated.phone ?? "",
        emergencyContactName: updated.emergencyContactName ?? "",
        emergencyContactPhone: updated.emergencyContactPhone ?? "",
      });
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || !error.fields) return;

      for (const name of fieldNames) {
        const message = error.fields[name]?.[0];
        if (message) setError(name, { message });
      }
    },
  });

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit((details) => save.mutate(details))}
      noValidate
    >
      <div className={styles.field}>
        <label htmlFor="phone">Phone</label>
        <input
          id="phone"
          type="tel"
          autoComplete="tel"
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? "phone-error" : undefined}
          {...register("phone")}
        />
        {errors.phone && (
          <p id="phone-error" className={styles.error}>
            {errors.phone.message}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor="emergencyContactName">Emergency contact name</label>
        <input
          id="emergencyContactName"
          type="text"
          aria-invalid={errors.emergencyContactName ? true : undefined}
          aria-describedby={
            errors.emergencyContactName
              ? "emergencyContactName-error"
              : undefined
          }
          {...register("emergencyContactName")}
        />
        {errors.emergencyContactName && (
          <p id="emergencyContactName-error" className={styles.error}>
            {errors.emergencyContactName.message}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor="emergencyContactPhone">Emergency contact phone</label>
        <input
          id="emergencyContactPhone"
          type="tel"
          aria-invalid={errors.emergencyContactPhone ? true : undefined}
          aria-describedby={
            errors.emergencyContactPhone
              ? "emergencyContactPhone-error"
              : undefined
          }
          {...register("emergencyContactPhone")}
        />
        {errors.emergencyContactPhone && (
          <p id="emergencyContactPhone-error" className={styles.error}>
            {errors.emergencyContactPhone.message}
          </p>
        )}
      </div>

      {save.isError &&
        !(save.error instanceof ApiError && save.error.fields) && (
          <p role="alert" className={styles.error}>
            {save.error.message}
          </p>
        )}

      <div className={styles.actions}>
        <button type="submit" disabled={save.isPending || !isDirty}>
          {save.isPending ? "Saving..." : "Save changes"}
        </button>
        <p role="status" className={styles.saved}>
          {save.isSuccess && !isDirty
            ? "Saved. Your manager has been notified."
            : ""}
        </p>
      </div>
    </form>
  );
}
