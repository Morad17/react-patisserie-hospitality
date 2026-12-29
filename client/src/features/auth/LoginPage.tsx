import { useQueryClient } from "@tanstack/react-query";
import { useState, type SubmitEvent } from "react";
import { Link, Navigate } from "react-router";
import { authClient } from "../../lib/authClient";
import styles from "./LoginPage.module.scss";
import { useMe } from "./useMe";

const DEMO_PASSWORD = "velvet-demo-2026";

const demoAccounts = [
  { label: "Admin", email: "admin@example.com" },
  { label: "Subiaco Manager", email: "manager@example.com" },
  { label: "Barista", email: "barista@example.com" },
];

export function LoginPage() {
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function logIn(loginEmail: string, loginPassword: string) {
    setError("");
    setIsLoading(true);

    const result = await authClient.signIn.email({
      email: loginEmail,
      password: loginPassword,
    });

    if (result.error) {
      setError(result.error.message ?? "Could not log in. Please try again.");
    } else {
      await queryClient.invalidateQueries({ queryKey: ["me"] });
    }

    setIsLoading(false);
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void logIn(email, password);
  }

  if (me) return <Navigate to="/" replace />;

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Velvet &amp; Cakes Hub</h1>
        <p className={styles.subtitle}>Log in to see your venues</p>

        <form className={styles.form} onSubmit={handleSubmit}>
          <label className={styles.field}>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label className={styles.field}>
            Password
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <button className={styles.primary} type="submit" disabled={isLoading}>
            {isLoading ? "Logging in..." : "Log in"}
          </button>
        </form>

        <h2 className={styles.demoTitle}>Or try a demo account</h2>
        <div className={styles.demoButtons}>
          {demoAccounts.map((account) => (
            <button
              key={account.email}
              className={styles.secondary}
              type="button"
              disabled={isLoading}
              onClick={() => void logIn(account.email, DEMO_PASSWORD)}
            >
              {account.label}
            </button>
          ))}
        </div>

        <p className={styles.careers}>
          Looking for work? <Link to="/careers">Join our team</Link>
        </p>
      </div>
    </main>
  );
}
