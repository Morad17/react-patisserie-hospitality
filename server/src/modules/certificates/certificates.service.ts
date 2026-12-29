import {
  certificateStatus,
  certificateTypes,
  perthDateOf,
  type CertificateInput,
  type CertificateStatus,
  type CertificateType,
} from "@velvet-cakes/shared";
import { prisma } from "../../db.js";

type CertificateRow = { type: CertificateType; expiresOn: string; reference: string | null };

// Every certificate type, in a fixed order, with its status. Types the person doesn't have show as MISSING.
function summarise(rows: CertificateRow[], today: string) {
  return certificateTypes.map((type) => {
    const row = rows.find((certificate) => certificate.type === type);

    return {
      type,
      expiresOn: row?.expiresOn ?? null,
      reference: row?.reference ?? null,
      status: (row ? certificateStatus(row.expiresOn, today) : "MISSING") as CertificateStatus,
    };
  });
}

const certificateFields = { type: true, expiresOn: true, reference: true } as const;

export async function listCertificates(staffProfileId: string) {
  const rows = await prisma.certificate.findMany({
    where: { staffProfileId },
    select: certificateFields,
  });

  return summarise(rows, perthDateOf(new Date()));
}

// Adding a type the person already has replaces it (e.g. after renewing First Aid)
export async function saveCertificate(
  staffProfileId: string,
  type: CertificateType,
  input: CertificateInput,
) {
  const data = { expiresOn: input.expiresOn, reference: input.reference || null };

  await prisma.certificate.upsert({
    where: { staffProfileId_type: { staffProfileId, type } },
    update: data,
    create: { ...data, staffProfileId, type },
  });

  return listCertificates(staffProfileId);
}

export async function removeCertificate(staffProfileId: string, type: CertificateType) {
  await prisma.certificate.deleteMany({ where: { staffProfileId, type } });
  return listCertificates(staffProfileId);
}

// Everyone whose home venue this is, with all their certificates
export async function venueCertificates(venueId: string) {
  const profiles = await prisma.staffProfile.findMany({
    where: { homeVenueId: venueId },
    select: {
      user: { select: { id: true, name: true } },
      certificates: { select: certificateFields },
    },
    orderBy: { user: { name: "asc" } },
  });

  const today = perthDateOf(new Date());

  return profiles.map((profile) => ({
    user: profile.user,
    certificates: summarise(profile.certificates, today),
  }));
}
