import type { JobRole } from "@velvet-cakes/shared";

export type Shift = {
  id: string;
  role: JobRole;
  startsAt: string;
  endsAt: string;
  publishedAt: string | null;
  user: { id: string; name: string };
};

// What the dialog is doing: editing an existing shift, or adding one on a given day
export type Editing = { shift: Shift } | { date: string };
