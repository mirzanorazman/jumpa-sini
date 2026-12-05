export type Meal = "breakfast" | "lunch" | "dinner" | "supper";
export type Kind = "restaurant" | "cafe";

export type LatLng = { lat: number; lng: number };

export type Person = {
  id: string;
  name: string;
  /** Rounded to ~500 m before storage. */
  loc: LatLng;
  /** Human label, e.g. "Shah Alam" or "Near me". */
  label: string;
  /** Device id of whoever added this person (self, or the plan creator). */
  addedBy: string;
};

export type OpeningPoint = { day: number; hour: number; minute: number };
export type OpeningPeriod = { open: OpeningPoint; close?: OpeningPoint };

/** Subset of a Places API (New) place that we request via field mask. */
export type RawPlace = {
  id: string;
  displayName?: { text: string };
  shortFormattedAddress?: string;
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  types?: string[];
  primaryType?: string;
  googleMapsUri?: string;
  businessStatus?: string;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  regularOpeningHours?: { periods?: OpeningPeriod[] };
  photos?: { name: string; authorAttributions?: { displayName: string; uri?: string }[] }[];
};

export type ShortlistPlace = {
  placeId: string;
  name: string;
  area: string;
  loc: LatLng;
  rating: number | null;
  reviews: number;
  priceLevel: number | null;
  /** true = open at planned time, null = hours not listed. */
  openAtMeal: boolean | null;
  mapsUrl: string;
  photo: { name: string; author?: string; authorUri?: string } | null;
  /** Driving seconds per person id; null when no route was found. */
  travel: Record<string, number | null>;
  /** true when travel times are straight-line estimates (budget fallback). */
  estimated: boolean;
};

export type PlanStatus = "open" | "locked";

export type Plan = {
  id: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  meal: Meal;
  /** ISO instant of the meal (UTC). */
  mealAt: string;
  /** ISO instant voting auto-closes. */
  deadline: string;
  kind: Kind;
  cuisine: string; // cuisine key, "any" for none
  includeNonHalal: boolean;
  status: PlanStatus;
  lockedPlaceId: string | null;
  searchCount: number;
  shortlist: ShortlistPlace[];
  searchedAt: string | null;
  searchNote: string | null;
};

export type PlanView = Plan & {
  people: Person[];
  votes: Record<string, string[]>; // placeId -> person/device ids
  you: { deviceId: string; name: string; isCreator: boolean };
};
