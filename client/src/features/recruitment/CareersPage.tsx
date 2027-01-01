import { useQuery } from "@tanstack/react-query";
import { employmentTypeLabels, jobRoleLabels } from "@velvet-cakes/shared";
import { Link } from "react-router";
import { api } from "../../lib/api";
import { PublicHeader } from "./PublicHeader";
import styles from "./Recruitment.module.scss";
import type { PublicJob } from "./recruitmentApi";
import { Spinner } from "../../components/Spinner";

// Public: every open role across the group
export function CareersPage() {
  const { data: jobs, isPending, error } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => api<PublicJob[]>("/jobs"),
  });

  return (
    <>
      <PublicHeader />
      <main className={styles.publicMain}>
        <h1 className={styles.title}>Join our team</h1>
        <p className={styles.lead}>
          We bake everything fresh across four Perth venues. If you love great coffee, beautiful
          pastry and looking after people, we'd love to hear from you.
        </p>

        {isPending && <Spinner label="Loading open roles..." />}
        {error && <p role="alert">{error.message}</p>}
        {jobs?.length === 0 && <p>We don't have any open roles right now. Check back soon.</p>}

        <ul className={styles.jobs}>
          {jobs?.map((job) => (
            <li key={job.id}>
              <h2>{jobRoleLabels[job.role]}</h2>
              <p className={styles.muted}>
                {job.venue.name} · {employmentTypeLabels[job.employmentType]}
              </p>
              <p>{job.description}</p>
              <Link
                to={`/careers/${job.id}`}
                className={styles.primaryLink}
                aria-label={`Apply for ${jobRoleLabels[job.role]} at ${job.venue.name}`}
              >
                Apply
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
