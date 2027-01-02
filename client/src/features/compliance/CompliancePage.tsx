import { useQuery } from "@tanstack/react-query";
import { certificateTypeLabels, certificateTypes, type CertificateStatus } from "@velvet-cakes/shared";
import { Link, useParams } from "react-router";
import { BackButton, TitleRow } from "../../components/BackButton";
import { api } from "../../lib/api";
import { useMe } from "../auth/useMe";
import styles from "./Compliance.module.scss";
import { formatDate, type StaffCertificates } from "./complianceApi";
import { StatusBadge } from "./StatusBadge";
import { Spinner } from "../../components/Spinner";

// Managers: every staff member's certificates at a glance, with the problems counted at the top
export function CompliancePage() {
  const { venueId = "" } = useParams();
  const { data: me } = useMe();
  const venueName = me?.memberships.find(({ venue }) => venue.id === venueId)?.venue.name;

  const { data: staff, isPending, error } = useQuery({
    queryKey: ["compliance", venueId],
    queryFn: () => api<StaffCertificates[]>(`/venues/${venueId}/compliance/certificates`),
  });

  if (isPending) return <Spinner label="Loading compliance..." />;

  if (error) {
    return (
      <>
        <BackButton fallback="/" />
        <p role="alert">{error.message}</p>
      </>
    );
  }

  const all = staff.flatMap((person) => person.certificates);
  const count = (status: CertificateStatus) => all.filter((c) => c.status === status).length;

  return (
    <>
      <TitleRow>
        <BackButton fallback="/" />
        <h1 className={styles.title}>Compliance{venueName ? `: ${venueName}` : ""}</h1>
      </TitleRow>

      <div className={styles.links}>
        <Link to={`/venues/${venueId}/checks`}>Daily checks</Link>
        <Link to="/allergens">Allergen register</Link>
      </div>

      <ul className={styles.summary} aria-label="Certificate summary">
        <li data-status="EXPIRED">
          <strong>{count("EXPIRED")}</strong> expired
        </li>
        <li data-status="EXPIRING">
          <strong>{count("EXPIRING")}</strong> expiring within 30 days
        </li>
        <li data-status="MISSING">
          <strong>{count("MISSING")}</strong> missing
        </li>
      </ul>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <caption className={styles.srOnly}>Certificates for each staff member</caption>
          <thead>
            <tr>
              <th scope="col">Staff member</th>
              {certificateTypes.map((type) => (
                <th key={type} scope="col">
                  {certificateTypeLabels[type]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {staff.map((person) => (
              <tr key={person.user.id}>
                <th scope="row">
                  <Link to={`/staff/${person.user.id}`}>{person.user.name}</Link>
                </th>
                {person.certificates.map((certificate) => (
                  <td key={certificate.type}>
                    <StatusBadge status={certificate.status} />
                    {certificate.expiresOn && (
                      <span className={styles.muted}> {formatDate(certificate.expiresOn)}</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className={styles.muted}>
        A Food Handler or Food Safety Supervisor certificate counts as food safety training on the
        roster. Open a staff member to add or renew their certificates.
      </p>
    </>
  );
}
