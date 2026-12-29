import { z } from "zod";

const DAY_MS = 24 * 60 * 60 * 1000;

// ---------- Certificates ----------

export const certificateTypes = ["FOOD_HANDLER", "FOOD_SAFETY_SUPERVISOR", "FIRST_AID"] as const;
export type CertificateType = (typeof certificateTypes)[number];

export const certificateTypeLabels: Record<CertificateType, string> = {
  FOOD_HANDLER: "Food Handler",
  FOOD_SAFETY_SUPERVISOR: "Food Safety Supervisor",
  FIRST_AID: "First Aid",
};

// Either of these counts as food safety training for the roster rule
export const FOOD_SAFETY_CERTIFICATES: CertificateType[] = ["FOOD_HANDLER", "FOOD_SAFETY_SUPERVISOR"];

export const certificateTypeSchema = z.enum(certificateTypes);

export const certificateSchema = z.object({
  expiresOn: z.iso.date({ error: "Choose an expiry date" }),
  reference: z.string().trim().max(100, "Keep it under 100 characters").optional(),
});

export type CertificateInput = z.infer<typeof certificateSchema>;

export const EXPIRING_SOON_DAYS = 30;

export type CertificateStatus = "VALID" | "EXPIRING" | "EXPIRED" | "MISSING";

export const certificateStatusLabels: Record<CertificateStatus, string> = {
  VALID: "Valid",
  EXPIRING: "Expiring soon",
  EXPIRED: "Expired",
  MISSING: "Missing",
};

// Dates are Perth dates, "YYYY-MM-DD". A certificate is still valid on its expiry date.
export function certificateStatus(expiresOn: string, today: string): CertificateStatus {
  if (expiresOn < today) return "EXPIRED";

  const daysLeft = (Date.parse(expiresOn) - Date.parse(today)) / DAY_MS;
  return daysLeft <= EXPIRING_SOON_DAYS ? "EXPIRING" : "VALID";
}

// ---------- Daily checklists ----------

export const checklistKinds = ["OPENING", "CLOSING", "CLEANING"] as const;
export type ChecklistKind = (typeof checklistKinds)[number];

export const checklistKindLabels: Record<ChecklistKind, string> = {
  OPENING: "Opening checks",
  CLOSING: "Closing checks",
  CLEANING: "Cleaning",
};

// The same checklists are used at every venue. Keys are stored in the database, labels are shown.
export const checklistItems: Record<ChecklistKind, { key: string; label: string }[]> = {
  OPENING: [
    { key: "HANDWASH_STOCKED", label: "Handwash stations stocked with soap and paper towel" },
    { key: "DISPLAY_CLEAN", label: "Display cabinets clean, stocked and labelled" },
    { key: "COFFEE_MACHINE_READY", label: "Coffee machine flushed and grinder calibrated" },
    { key: "DELIVERIES_CHECKED", label: "Deliveries checked and put away" },
  ],
  CLOSING: [
    { key: "FOOD_COVERED", label: "Food covered, labelled and stored" },
    { key: "WASTE_RECORDED", label: "Unsold stock recorded as waste" },
    { key: "MACHINE_BACKFLUSHED", label: "Coffee machine backflushed and cleaned" },
    { key: "DOORS_LOCKED", label: "Doors locked and alarm set" },
  ],
  CLEANING: [
    { key: "BENCHES_SANITISED", label: "Benches and boards sanitised" },
    { key: "FLOORS_MOPPED", label: "Floors swept and mopped" },
    { key: "BINS_EMPTIED", label: "Bins emptied and relined" },
    { key: "FRIDGE_SEALS_WIPED", label: "Fridge seals and handles wiped" },
  ],
};

export const checklistKindSchema = z.enum(checklistKinds);

export function isChecklistItem(kind: ChecklistKind, item: string) {
  return checklistItems[kind].some((entry) => entry.key === item);
}

export const checkUpdateSchema = z.object({
  done: z.boolean(),
});

// ---------- Temperature logs ----------

// Cold food must be kept at 5°C or colder, and frozen food at -15°C or colder
export const temperatureUnits = [
  { key: "DISPLAY_CABINET", label: "Display cabinet", max: 5 },
  { key: "COOLROOM", label: "Coolroom", max: 5 },
  { key: "FREEZER", label: "Freezer", max: -15 },
] as const;

export type TemperatureUnitKey = (typeof temperatureUnits)[number]["key"];

const temperatureUnitKeys = temperatureUnits.map((unit) => unit.key) as [
  TemperatureUnitKey,
  ...TemperatureUnitKey[],
];

export function temperatureUnit(key: TemperatureUnitKey) {
  return temperatureUnits.find((unit) => unit.key === key)!;
}

export function temperatureInRange(key: TemperatureUnitKey, reading: number) {
  return reading <= temperatureUnit(key).max;
}

export const temperatureLogSchema = z.object({
  unit: z.enum(temperatureUnitKeys, { error: "Choose a fridge or freezer" }),
  reading: z
    .number({ error: "Enter the temperature" })
    .min(-40, "That's too cold to be right")
    .max(40, "That's too hot to be right"),
  note: z.string().trim().max(200, "Keep it under 200 characters").optional(),
});

export type TemperatureLogInput = z.infer<typeof temperatureLogSchema>;

// ---------- Allergen register ----------

export const allergens = ["NUTS", "GLUTEN", "DAIRY", "EGG"] as const;
export type Allergen = (typeof allergens)[number];

export const allergenLabels: Record<Allergen, string> = {
  NUTS: "Nuts",
  GLUTEN: "Gluten",
  DAIRY: "Dairy",
  EGG: "Egg",
};

export const productSchema = z.object({
  name: z.string().trim().min(1, "Enter a product name").max(100),
  category: z.string().trim().max(50).optional(),
  allergens: z.array(z.enum(allergens)),
});

export type ProductInput = z.infer<typeof productSchema>;
