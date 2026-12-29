import type {
  Allergen,
  CertificateStatus,
  CertificateType,
  ChecklistKind,
  TemperatureUnitKey,
} from "@velvet-cakes/shared";

export type Certificate = {
  type: CertificateType;
  expiresOn: string | null;
  reference: string | null;
  status: CertificateStatus;
};

export type StaffCertificates = {
  user: { id: string; name: string };
  certificates: Certificate[];
};

export type DailyChecks = {
  date: string;
  checklists: {
    kind: ChecklistKind;
    items: {
      key: string;
      label: string;
      done: boolean;
      completedAt: string | null;
      completedBy: string | null;
    }[];
  }[];
  temperatures: {
    id: string;
    unit: TemperatureUnitKey;
    reading: number;
    inRange: boolean;
    note: string | null;
    recordedAt: string;
    recordedBy: string | null;
  }[];
};

export type Product = {
  id: string;
  name: string;
  category: string | null;
  allergens: Allergen[];
};

const dateFormat = new Intl.DateTimeFormat("en-AU", { dateStyle: "medium", timeZone: "UTC" });

// Formats a "YYYY-MM-DD" date, e.g. "3 Mar 2027"
export function formatDate(date: string) {
  return dateFormat.format(new Date(`${date}T00:00:00Z`));
}
