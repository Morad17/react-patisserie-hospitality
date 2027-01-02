import { createContext, useContext } from "react";
import type { Me } from "../auth/useMe";

export type Membership = Me["memberships"][number];

type ActiveVenue = {
  active: Membership | undefined;
  setActiveId: (venueId: string) => void;
};

// The venue picked on the home page. Layout provides it, so the sidebar and the home page
// always agree on which venue is active.
export const ActiveVenueContext = createContext<ActiveVenue>({
  active: undefined,
  setActiveId: () => {},
});

export const useActiveVenue = () => useContext(ActiveVenueContext);
