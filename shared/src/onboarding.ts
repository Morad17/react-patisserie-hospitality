import { z } from "zod";

// The same onboarding checklist is used at every venue.
// To change it, edit this list: new items appear for everyone straight away.
export const onboardingItems = [
  { key: "TAX_FILE_DECLARATION", label: "Tax file number declaration" },
  { key: "SUPER_CHOICE", label: "Superannuation choice form" },
  { key: "BANK_DETAILS", label: "Bank details" },
  { key: "FOOD_HANDLER_CERTIFICATE", label: "Food Handler certificate" },
  { key: "UNIFORM_ISSUED", label: "Uniform issued" },
  { key: "VENUE_INDUCTION", label: "Venue induction" },
  { key: "TRIAL_SHIFT", label: "Trial shift completed" },
] as const;

export type OnboardingItemKey = (typeof onboardingItems)[number]["key"];

export const onboardingItemKeys = onboardingItems.map((item) => item.key) as [
  OnboardingItemKey,
  ...OnboardingItemKey[],
];

export const onboardingItemKeySchema = z.enum(onboardingItemKeys);

export const onboardingUpdateSchema = z.object({
  done: z.boolean(),
});
