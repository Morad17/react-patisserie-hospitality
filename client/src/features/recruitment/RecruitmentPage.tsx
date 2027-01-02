import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  applicationStageLabels,
  employmentTypeLabels,
  employmentTypes,
  jobRoleLabels,
  jobRoles,
  openingSchema,
  pipelineStages,
  type ApplicationStage,
  type OpeningInput,
} from "@velvet-cakes/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router";
import { BackButton, TitleRow } from "../../components/BackButton";
import { api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import { InviteLinkPanel } from "../staff/InviteLinkPanel";
import formStyles from "../staff/Staff.module.scss";
import styles from "./Recruitment.module.scss";
import type { Application, MoveResult, Opening } from "./recruitmentApi";
import { Spinner } from "../../components/Spinner";

const dateFormat = new Intl.DateTimeFormat("en-AU", { dateStyle: "medium" });

// The stage after this one on the board, if there is one
function nextStage(stage: ApplicationStage): ApplicationStage | null {
  const index = pipelineStages.indexOf(stage as (typeof pipelineStages)[number]);
  return index >= 0 && index < pipelineStages.length - 1 ? pipelineStages[index + 1] : null;
}

export function RecruitmentPage() {
  const { venueId = "" } = useParams();
  const { data: me } = useMe();
  const venueName = me?.memberships.find(({ venue }) => venue.id === venueId)?.venue.name;
  const queryClient = useQueryClient();
  const [hired, setHired] = useState<{ name: string; link: string; emailSent: boolean } | null>(null);

  const openings = useQuery({
    queryKey: ["openings", venueId],
    queryFn: () => api<Opening[]>(`/venues/${venueId}/openings`),
  });

  const applications = useQuery({
    queryKey: ["applications", venueId],
    queryFn: () => api<Application[]>(`/venues/${venueId}/applications`),
  });

  const move = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: ApplicationStage }) =>
      api<MoveResult>(`/venues/${venueId}/applications/${id}`, { method: "PATCH", body: { stage } }),
    onSuccess: async (result) => {
      if (result.hired) {
        setHired({
          name: result.application.name,
          link: result.hired.inviteLink,
          emailSent: result.hired.emailSent,
        });
        // A new staff member now exists, so the staff list is out of date
        await queryClient.invalidateQueries({ queryKey: ["staff", venueId] });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["applications", venueId] }),
        queryClient.invalidateQueries({ queryKey: ["openings", venueId] }),
      ]);
    },
  });

  const toggleOpening = useMutation({
    mutationFn: ({ id, isOpen }: { id: string; isOpen: boolean }) =>
      api<void>(`/venues/${venueId}/openings/${id}`, { method: "PATCH", body: { isOpen } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["openings", venueId] }),
  });

  function moveTo(application: Application, stage: ApplicationStage) {
    if (
      stage === "HIRED" &&
      !window.confirm(`Hire ${application.name}? This creates their staff account at this venue.`)
    ) {
      return;
    }
    move.mutate({ id: application.id, stage });
  }

  const error = openings.error ?? applications.error;
  if (error) {
    return (
      <>
        <BackButton fallback="/" />
        <p role="alert">{error.message}</p>
      </>
    );
  }

  const all = applications.data ?? [];
  const rejected = all.filter((application) => application.stage === "REJECTED");

  return (
    <>
      <TitleRow>
        <BackButton fallback="/" />
        <h1 className={styles.title}>Recruitment{venueName ? `: ${venueName}` : ""}</h1>
      </TitleRow>
      <p className={styles.muted}>
        Open roles appear on the public <Link to="/careers">careers page</Link>.
      </p>

      {hired && (
        <section className={styles.card} aria-labelledby="hired-heading">
          <h2 id="hired-heading">{hired.name} is now on the team</h2>
          <InviteLinkPanel name={hired.name} link={hired.link} emailSent={hired.emailSent} />
        </section>
      )}

      {move.isError && (
        <p role="alert" className={formStyles.error}>
          {move.error.message}
        </p>
      )}

      <h2 className={styles.sectionTitle}>Candidates</h2>
      {applications.isPending ? (
        <Spinner label="Loading candidates..." />
      ) : (
        <div className={styles.boardWrapper}>
          <div className={styles.board}>
            {pipelineStages.map((stage) => {
              const inStage = all.filter((application) => application.stage === stage);

              return (
                <section key={stage} className={styles.column} aria-labelledby={`stage-${stage}`}>
                  <h3 id={`stage-${stage}`}>
                    {applicationStageLabels[stage]} <span className={styles.count}>{inStage.length}</span>
                  </h3>

                  <ul>
                    {inStage.map((application) => (
                      <li key={application.id}>
                        <CandidateCard
                          venueId={venueId}
                          application={application}
                          busy={move.isPending}
                          onMove={(next) => moveTo(application, next)}
                        />
                      </li>
                    ))}
                  </ul>
                  {inStage.length === 0 && <p className={styles.muted}>Nobody here</p>}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {rejected.length > 0 && (
        <details className={styles.rejected}>
          <summary>Rejected ({rejected.length})</summary>
          <ul>
            {rejected.map((application) => (
              <li key={application.id}>
                <span>
                  {application.name} · {jobRoleLabels[application.opening.role]}
                </span>
                <button type="button" onClick={() => moveTo(application, "APPLIED")} disabled={move.isPending}>
                  Restore<span className={styles.srOnly}> {application.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <h2 className={styles.sectionTitle}>Job openings</h2>
      {openings.data && (
        <ul className={styles.openings}>
          {openings.data.map((opening) => (
            <li key={opening.id} data-open={opening.isOpen}>
              <div>
                <strong>{jobRoleLabels[opening.role]}</strong> · {employmentTypeLabels[opening.employmentType]}
                <p className={styles.muted}>
                  {opening.isOpen ? "Open" : "Closed"} · {opening.activeApplicants} active{" "}
                  {opening.activeApplicants === 1 ? "candidate" : "candidates"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleOpening.mutate({ id: opening.id, isOpen: !opening.isOpen })}
                disabled={toggleOpening.isPending}
              >
                {opening.isOpen ? "Close" : "Reopen"}
                <span className={styles.srOnly}> {jobRoleLabels[opening.role]} opening</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <NewOpeningForm venueId={venueId} />
    </>
  );
}

type CandidateCardProps = {
  venueId: string;
  application: Application;
  busy: boolean;
  onMove: (stage: ApplicationStage) => void;
};

function CandidateCard({ venueId, application, busy, onMove }: CandidateCardProps) {
  const next = nextStage(application.stage);

  return (
    <article className={styles.candidate} aria-label={application.name}>
      <strong>{application.name}</strong>
      <span>{jobRoleLabels[application.opening.role]}</span>
      <span className={styles.muted}>Applied {dateFormat.format(new Date(application.createdAt))}</span>

      <details>
        <summary>Details</summary>
        <p>
          <a href={`mailto:${application.email}`}>{application.email}</a>
          <br />
          {application.phone}
        </p>
        {application.message && <p>"{application.message}"</p>}
      </details>

      {application.cvFileName && (
        <a href={`/api/venues/${venueId}/applications/${application.id}/cv`} className={styles.cvLink}>
          Download CV<span className={styles.srOnly}> for {application.name}</span>
        </a>
      )}

      {application.stage === "HIRED" ? (
        application.hiredUserId && <Link to={`/staff/${application.hiredUserId}`}>View staff profile</Link>
      ) : (
        <div className={styles.cardActions}>
          {next && (
            <button type="button" onClick={() => onMove(next)} disabled={busy}>
              {next === "HIRED" ? "Hire" : `Move to ${applicationStageLabels[next].toLowerCase()}`}
              <span className={styles.srOnly}> {application.name}</span>
            </button>
          )}
          <button type="button" className={styles.linkButton} onClick={() => onMove("REJECTED")} disabled={busy}>
            Reject<span className={styles.srOnly}> {application.name}</span>
          </button>
        </div>
      )}
    </article>
  );
}

function NewOpeningForm({ venueId }: { venueId: string }) {
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<OpeningInput>({
    resolver: zodResolver(openingSchema),
    defaultValues: { role: "BARISTA", employmentType: "CASUAL", description: "" },
  });

  const create = useMutation({
    mutationFn: (input: OpeningInput) =>
      api(`/venues/${venueId}/openings`, { method: "POST", body: input }),
    onSuccess: async () => {
      reset();
      await queryClient.invalidateQueries({ queryKey: ["openings", venueId] });
    },
  });

  return (
    <section className={styles.card} aria-labelledby="new-opening-heading">
      <h2 id="new-opening-heading">Post a new opening</h2>
      <form className={formStyles.form} onSubmit={handleSubmit((input) => create.mutate(input))} noValidate>
        <div className={styles.twoColumns}>
          <div className={formStyles.field}>
            <label htmlFor="opening-role">Role</label>
            <select id="opening-role" {...register("role")}>
              {jobRoles.map((role) => (
                <option key={role} value={role}>
                  {jobRoleLabels[role]}
                </option>
              ))}
            </select>
          </div>

          <div className={formStyles.field}>
            <label htmlFor="opening-type">Employment</label>
            <select id="opening-type" {...register("employmentType")}>
              {employmentTypes.map((type) => (
                <option key={type} value={type}>
                  {employmentTypeLabels[type]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={formStyles.field}>
          <label htmlFor="opening-description">Description</label>
          <textarea
            id="opening-description"
            rows={4}
            {...register("description")}
            aria-invalid={errors.description ? true : undefined}
          />
          {errors.description && <p className={formStyles.error}>{errors.description.message}</p>}
        </div>

        {create.isError && (
          <p role="alert" className={formStyles.error}>
            {create.error.message}
          </p>
        )}

        <button type="submit" disabled={create.isPending}>
          {create.isPending ? "Posting..." : "Post opening"}
        </button>
      </form>
    </section>
  );
}
