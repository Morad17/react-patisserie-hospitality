import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { setPasswordSchema, type SetPassword } from "@velvet-cakes/shared";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router";
import { api } from "../../lib/api";
import { authClient } from "../../lib/authClient";
import styles from "../auth/LoginPage.module.scss";

type Invite = { name: string; email: string };

export function InvitePage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const invite = useQuery({
    queryKey: ["invite", token],
    queryFn: () => api<Invite>(`/invites/${token}`),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(setPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const accept = useMutation({
    mutationFn: async (input: SetPassword) => {
      await api<void>(`/invites/${token}/accept`, {
        method: "POST",
        body: input,
      });

      // Log them straight in with the password they just chose
      const result = await authClient.signIn.email({
        email: invite.data!.email,
        password: input.password,
      });
      if (result.error) throw new Error("Your password is set. Please log in.");
    },
    onSuccess: async () => {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "me",
      });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      navigate("/", { replace: true });
    },
  });

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Velvet &amp; Cakes Hub</h1>

        {invite.isPending && <p>Checking your invite...</p>}

        {invite.isError && (
          <p role="alert" className={styles.error}>
            {invite.error.message}. Ask your manager for a new link.
          </p>
        )}

        {invite.isSuccess && (
          <>
            <p className={styles.subtitle}>
              Hi {invite.data.name}, choose a password to finish setting up your
              account ({invite.data.email}).
            </p>

            <form
              className={styles.form}
              onSubmit={handleSubmit((input) => accept.mutate(input))}
              noValidate
            >
              <label className={styles.field}>
                New password
                <input
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={errors.password ? true : undefined}
                  {...register("password")}
                />
                {errors.password && (
                  <span className={styles.error}>
                    {errors.password.message}
                  </span>
                )}
              </label>

              <label className={styles.field}>
                Confirm password
                <input
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={errors.confirmPassword ? true : undefined}
                  {...register("confirmPassword")}
                />
                {errors.confirmPassword && (
                  <span className={styles.error}>
                    {errors.confirmPassword.message}
                  </span>
                )}
              </label>

              {accept.isError && (
                <p role="alert" className={styles.error}>
                  {accept.error.message}
                </p>
              )}

              <button
                className={styles.primary}
                type="submit"
                disabled={accept.isPending}
              >
                {accept.isPending ? "Setting up..." : "Set password and log in"}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
