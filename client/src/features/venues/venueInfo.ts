// Display details the database doesn't hold. The venues are fictional, so each map pin sits
// on the centre of the real suburb rather than a street address.
type VenueInfo = {
  suburb: string;
  type: "Patisserie" | "Kiosk";
  lat: number;
  lon: number;
};

const venueInfo: Record<string, VenueInfo> = {
  "Velvet & Cakes Osborne Park": {
    suburb: "Osborne Park",
    type: "Patisserie",
    lat: -31.9006,
    lon: 115.8106,
  },
  "Velvet & Cakes Subiaco": {
    suburb: "Subiaco",
    type: "Patisserie",
    lat: -31.9478,
    lon: 115.8264,
  },
  "Velvet & Cakes Mount Lawley": {
    suburb: "Mount Lawley",
    type: "Kiosk",
    lat: -31.934,
    lon: 115.8718,
  },
  "Velvet & Cakes Belmont": {
    suburb: "Belmont",
    type: "Kiosk",
    lat: -31.944,
    lon: 115.925,
  },
};

export function getVenueInfo(name: string): VenueInfo | undefined {
  return venueInfo[name];
}

export function shortVenueName(name: string) {
  return name.replace("Velvet & Cakes ", "");
}

// "Velvet & Cakes Mount Lawley" -> "/images/venues/mount-lawley.jpg"
export function venueImage(name: string) {
  return `/images/venues/${shortVenueName(name).toLowerCase().replace(/\s+/g, "-")}.jpg`;
}
