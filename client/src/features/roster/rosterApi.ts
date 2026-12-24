import type { RosterShift } from "@velvet-cakes/shared";

// The API sends dates as strings, and the roster also knows whether a shift is published
export type Shift = RosterShift & {
  startsAt: string;
  endsAt: string;
  publishedAt: string | null;
};

// What the dialog is doing: editing an existing shift, or adding one on a given day
export type Editing = { shift: Shift } | { date: string };
