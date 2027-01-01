import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  certificateSchema,
  certificateTypeLabels,
  type CertificateInput,
  type CertificateType,
} from "@velvet-cakes/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { api } from "../../lib/api";
import formStyles from "../staff/Staff.module.scss";
import styles from "./Compliance.module.scss";
import { formatDate, type Certificate } from "./complianceApi";
import { StatusBadge } from "./StatusBadge";
import { Spinner } from "../../components/Spinner";

type Props = {
  userId: string;
  canEdit: boolean;
};

// Shown on a staff profile. Managers can add, renew and remove; staff see their own.
export function CertificatesSection({ userId, canEdit }: Props) {
  const queryKey = ["certificates", userId];
  const [editing, setEditing] = useState<CertificateType | null>(null);

  const { data: certificates, isPending, error } = useQuery({
    queryKey,
    queryFn: () => api<Certificate[]>(`/staff/${userId}/certificates`),
  });

  if (isPending) return <Spinner label="Loading certificates..." />;
  if (error) return <p role="alert">{error.message}</p>;

  return (
    <ul className={styles.certificates}>
      {certificates.map((certificate) => (
        <li key={certificate.type}>
          <div className={styles.certificateRow}>
            <div>
              <strong>{certificateTypeLabels[certificate.type]}</strong>
              <p className={styles.muted}>
                {certificate.expiresOn ? `Expires ${formatDate(certificate.expiresOn)}` : "Not on file"}
                {certificate.reference && ` · Ref ${certificate.reference}`}
              </p>
            </div>
            <StatusBadge status={certificate.status} />
            {canEdit && editing !== certificate.type && (
              <button type="button" onClick={() => setEditing(certificate.type)}>
                {certificate.expiresOn ? "Update" : "Add"}
              </button>
            )}
          </div>

          {editing === certificate.type && (
            <CertificateForm
              userId={userId}
              certificate={certificate}
              onDone={() => setEditing(null)}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

type FormProps = {
  userId: string;
  certificate: Certificate;
  onDone: () => void;
};

function CertificateForm({ userId, certificate, onDone }: FormProps) {
  const queryClient = useQueryClient();
  const url = `/staff/${userId}/certificates/${certificate.type}`;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CertificateInput>({
    resolver: zodResolver(certificateSchema),
    defaultValues: {
      expiresOn: certificate.expiresOn ?? "",
      reference: certificate.reference ?? "",
    },
  });

  // Both return the updated list, so the cache can be replaced without another request
  const onSuccess = (updated: Certificate[]) => {
    queryClient.setQueryData(["certificates", userId], updated);
    onDone();
  };

  const save = useMutation({
    mutationFn: (input: CertificateInput) => api<Certificate[]>(url, { method: "PUT", body: input }),
    onSuccess,
  });

  const remove = useMutation({
    mutationFn: () => api<Certificate[]>(url, { method: "DELETE" }),
    onSuccess,
  });

  const error = save.error ?? remove.error;
  const idPrefix = `cert-${certificate.type}`;

  return (
    <form
      className={`${formStyles.form} ${styles.inlineForm}`}
      onSubmit={handleSubmit((input) => save.mutate(input))}
      noValidate
    >
      <div className={formStyles.field}>
        <label htmlFor={`${idPrefix}-expires`}>Expiry date</label>
        <input
          id={`${idPrefix}-expires`}
          type="date"
          {...register("expiresOn")}
          aria-invalid={errors.expiresOn ? true : undefined}
        />
        {errors.expiresOn && <p className={formStyles.error}>{errors.expiresOn.message}</p>}
      </div>

      <div className={formStyles.field}>
        <label htmlFor={`${idPrefix}-reference`}>Certificate number (optional)</label>
        <input id={`${idPrefix}-reference`} {...register("reference")} />
        {errors.reference && <p className={formStyles.error}>{errors.reference.message}</p>}
      </div>

      {error && (
        <p role="alert" className={formStyles.error}>
          {error.message}
        </p>
      )}

      <div className={styles.formActions}>
        {certificate.expiresOn && (
          <button
            type="button"
            className={styles.dangerButton}
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
          >
            Remove
          </button>
        )}
        <button type="button" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}
