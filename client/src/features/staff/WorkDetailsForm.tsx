import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { staffDetailsSchema, type StaffDetails } from "@velvet-cakes/shared";
import { FormProvider, useForm } from "react-hook-form";
import { api } from "../../lib/api";
import styles from "./Staff.module.scss";
import { StaffDetailsFields } from "./StaffDetailsFields";
import type { StaffProfile } from "./staffApi";

export function WorkDetailsForm({ profile }: { profile: StaffProfile }) {
  const queryClient = useQueryClient();

  const form = useForm({
    resolver: zodResolver(staffDetailsSchema),
    defaultValues: {
      employmentType: profile.employmentType,
      jobRoles: profile.jobRoles,
    },
  });

  const save = useMutation({
    mutationFn: (details: StaffDetails) =>
      api<StaffProfile>(`/staff/${profile.user.id}`, {
        method: "PATCH",
        body: details,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["profile", updated.user.id], updated);
      // Update this person in the saved staff list too, so going back shows the change straight away
      queryClient.setQueryData<StaffProfile[]>(
        ["staff", updated.homeVenue.id],
        (list) =>
          list?.map((person) =>
            person.user.id === updated.user.id ? updated : person,
          ),
      );
      form.reset({
        employmentType: updated.employmentType,
        jobRoles: updated.jobRoles,
      });
    },
  });

  return (
    <FormProvider {...form}>
      <form
        className={styles.form}
        onSubmit={form.handleSubmit((details) => save.mutate(details))}
        noValidate
      >
        <StaffDetailsFields />

        {save.isError && (
          <p role="alert" className={styles.error}>
            {save.error.message}
          </p>
        )}

        <div className={styles.actions}>
          <button
            type="submit"
            disabled={save.isPending || !form.formState.isDirty}
          >
            {save.isPending ? "Saving..." : "Save work details"}
          </button>
          <p role="status" className={styles.saved}>
            {save.isSuccess && !form.formState.isDirty ? "Saved." : ""}
          </p>
        </div>
      </form>
    </FormProvider>
  );
}
