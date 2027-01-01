import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  CV_MAX_BYTES,
  applicationSchema,
  cvMimeTypes,
  employmentTypeLabels,
  jobRoleLabels,
  type ApplicationInput,
} from "@velvet-cakes/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router";
import { api } from "../../lib/api";
import formStyles from "../staff/Staff.module.scss";
import { PublicHeader } from "./PublicHeader";
import styles from "./Recruitment.module.scss";
import type { PublicJob } from "./recruitmentApi";
import { Spinner } from "../../components/Spinner";

// Public: the application form for one job
export function ApplyPage() {
  const { openingId = "" } = useParams();
  const [cv, setCv] = useState<File | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);

  const job = useQuery({
    queryKey: ["jobs", openingId],
    queryFn: () => api<PublicJob>(`/jobs/${openingId}`),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: { name: "", email: "", phone: "", message: "", website: "" },
  });

  // The file can't go in JSON, so the whole form is sent as FormData
  const apply = useMutation({
    mutationFn: (values: ApplicationInput) => {
      const form = new FormData();
      for (const [key, value] of Object.entries(values)) {
        if (value) form.append(key, value);
      }
      if (cv) form.append("cv", cv);
      return api(`/jobs/${openingId}/apply`, { method: "POST", body: form });
    },
  });

  // Checked in the browser for a quick answer; the server checks again
  function chooseFile(file: File | undefined) {
    setCv(null);
    setCvError(null);
    if (!file) return;

    if (!cvMimeTypes.includes(file.type)) {
      setCvError("Choose a PDF or Word document");
    } else if (file.size > CV_MAX_BYTES) {
      setCvError("Your CV must be 5 MB or smaller");
    } else {
      setCv(file);
    }
  }

  const onSubmit = handleSubmit((values) => {
    if (!cv) {
      setCvError(cvError ?? "Attach your CV");
      return;
    }
    apply.mutate(values);
  });

  return (
    <>
      <PublicHeader />
      <main className={styles.publicMain}>
        <Link to="/careers" className={styles.back}>
          ← All open roles
        </Link>

        {job.isPending && <Spinner label="Loading..." />}
        {job.error && <p role="alert">{job.error.message}</p>}

        {job.data && (
          <>
            <h1 className={styles.title}>{jobRoleLabels[job.data.role]}</h1>
            <p className={styles.muted}>
              {job.data.venue.name} · {employmentTypeLabels[job.data.employmentType]}
            </p>
            <p>{job.data.description}</p>

            {apply.isSuccess ? (
              <div className={styles.success} role="status">
                <h2>Thanks for applying!</h2>
                <p>We've received your application. The venue manager will be in touch.</p>
              </div>
            ) : (
              <form className={`${formStyles.form} ${styles.card}`} onSubmit={onSubmit} noValidate>
                <h2>Apply</h2>

                <div className={formStyles.field}>
                  <label htmlFor="apply-name">Full name</label>
                  <input id="apply-name" autoComplete="name" {...register("name")} aria-invalid={errors.name ? true : undefined} />
                  {errors.name && <p className={formStyles.error}>{errors.name.message}</p>}
                </div>

                <div className={formStyles.field}>
                  <label htmlFor="apply-email">Email</label>
                  <input id="apply-email" type="email" autoComplete="email" {...register("email")} aria-invalid={errors.email ? true : undefined} />
                  {errors.email && <p className={formStyles.error}>{errors.email.message}</p>}
                </div>

                <div className={formStyles.field}>
                  <label htmlFor="apply-phone">Phone</label>
                  <input id="apply-phone" type="tel" autoComplete="tel" {...register("phone")} aria-invalid={errors.phone ? true : undefined} />
                  {errors.phone && <p className={formStyles.error}>{errors.phone.message}</p>}
                </div>

                <div className={formStyles.field}>
                  <label htmlFor="apply-message">Tell us about yourself (optional)</label>
                  <textarea id="apply-message" rows={4} {...register("message")} />
                  {errors.message && <p className={formStyles.error}>{errors.message.message}</p>}
                </div>

                <div className={formStyles.field}>
                  <label htmlFor="apply-cv">CV (PDF or Word, up to 5 MB)</label>
                  <input
                    id="apply-cv"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(event) => chooseFile(event.target.files?.[0])}
                    aria-invalid={cvError ? true : undefined}
                    aria-describedby={cvError ? "apply-cv-error" : undefined}
                  />
                  {cvError && (
                    <p id="apply-cv-error" className={formStyles.error}>
                      {cvError}
                    </p>
                  )}
                </div>

                {/* Honeypot: hidden from people and screen readers, so only bots fill it in */}
                <div className={styles.honeypot} aria-hidden="true">
                  <label htmlFor="apply-website">Website</label>
                  <input id="apply-website" tabIndex={-1} autoComplete="off" {...register("website")} />
                </div>

                {apply.isError && (
                  <p role="alert" className={formStyles.error}>
                    {apply.error.message}
                  </p>
                )}

                <button type="submit" disabled={apply.isPending}>
                  {apply.isPending ? "Sending..." : "Send application"}
                </button>
              </form>
            )}
          </>
        )}
      </main>
    </>
  );
}
