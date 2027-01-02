import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { newStaffSchema, type NewStaff } from "@velvet-cakes/shared";
import { FormProvider, useForm } from "react-hook-form";
import { Link, useParams } from "react-router";
import { BackButton, TitleRow } from "../../components/BackButton";
import { ApiError, api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import { InviteLinkPanel } from "./InviteLinkPanel";
import styles from "./Staff.module.scss";
import { StaffDetailsFields } from "./StaffDetailsFields";
import type { InviteResult, StaffProfile } from "./staffApi";

type CreateResult = InviteResult & { profile: StaffProfile };

const fieldNames = ["name", "email", "employmentType", "jobRoles"] as const;

export function AddStaffPage() {
  const { venueId = "" } = useParams();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const venueName = me?.memberships.find(
    (membership) => membership.venue.id === venueId,
  )?.venue.name;

  const form = useForm({
    resolver: zodResolver(newStaffSchema),
    defaultValues: {
      name: "",
      email: "",
      employmentType: "CASUAL",
      jobRoles: [],
    },
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = form;

  const create = useMutation({
    mutationFn: (input: NewStaff) =>
      api<CreateResult>(`/venues/${venueId}/staff`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["staff", venueId] }),
    onError: (error) => {
      if (!(error instanceof ApiError)) return;

      if (error.status === 409) {
        setError("email", { message: error.message });
        return;
      }

      for (const name of fieldNames) {
        const message = error.fields?.[name]?.[0];
        if (message) setError(name, { message });
      }
    },
  });

  if (create.isSuccess) {
    const { profile, inviteLink, emailSent } = create.data;

    return (
      <>
        <h1 className={styles.title}>{profile.user.name} has been added</h1>
        <section className={styles.card}>
          <InviteLinkPanel
            name={profile.user.name}
            link={inviteLink}
            emailSent={emailSent}
          />
        </section>
        <div className={styles.links}>
          <Link to={`/staff/${profile.user.id}`}>View their profile</Link>
          <Link to={`/venues/${venueId}/staff`}>Back to staff list</Link>
          <button type="button" onClick={() => create.reset()}>
            Add someone else
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <TitleRow>
        <BackButton fallback={`/venues/${venueId}/staff`} />
        <h1 className={styles.title}>
          Add staff{venueName ? ` to ${venueName}` : ""}
        </h1>
      </TitleRow>

      <section className={styles.card}>
        <FormProvider {...form}>
          <form
            className={styles.form}
            onSubmit={handleSubmit((input) => create.mutate(input))}
            noValidate
          >
            <div className={styles.field}>
              <label htmlFor="name">Full name</label>
              <input
                id="name"
                type="text"
                autoComplete="off"
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "name-error" : undefined}
                {...register("name")}
              />
              {errors.name && (
                <p id="name-error" className={styles.error}>
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="off"
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? "email-error" : undefined}
                {...register("email")}
              />
              {errors.email && (
                <p id="email-error" className={styles.error}>
                  {errors.email.message}
                </p>
              )}
            </div>

            <StaffDetailsFields />

            {create.isError &&
              !(
                create.error instanceof ApiError &&
                (create.error.fields || create.error.status === 409)
              ) && (
                <p role="alert" className={styles.error}>
                  {create.error.message}
                </p>
              )}

            <div className={styles.actions}>
              <button type="submit" disabled={create.isPending}>
                {create.isPending ? "Adding..." : "Add and create invite link"}
              </button>
            </div>
          </form>
        </FormProvider>
      </section>
    </>
  );
}
