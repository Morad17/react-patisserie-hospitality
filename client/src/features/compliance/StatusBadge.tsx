import { certificateStatusLabels, type CertificateStatus } from "@velvet-cakes/shared";
import styles from "./Compliance.module.scss";

// The colour comes from data-status; the words are always shown, so it never relies on colour alone
export function StatusBadge({ status }: { status: CertificateStatus }) {
  return (
    <span className={styles.badge} data-status={status}>
      {certificateStatusLabels[status]}
    </span>
  );
}
