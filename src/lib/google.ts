import "server-only";
import type { LatLng, RawPlace } from "./types";

const FIELDS = [
  "id",
  "displayName",
  "shortFormattedAddress",
  "formattedAddress",
  "location",
  "types",
  "primaryType",
  "googleMapsUri",
  "businessStatus",
  "rating",
  "userRatingCount",
  "priceLevel",
  "regularOpeningHours",
  "photos",
]
  .map((f) => `places.${f}`)
  .join(",");

function serverKey() {
  const k = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!k) throw new GoogleError("GOOGLE_MAPS_SERVER_KEY is not set", 500);
  return k;
}

export class GoogleError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export type TextSearchInput = {
  textQuery: string;
  includedType: string;
  rect: { low: { latitude: number; longitude: number }; high: { latitude: number; longitude: number } };
};

/** Places API (New) Text Search — billed as Text Search Enterprise (rating + hours fields). */
export async function textSearch(input: TextSearchInput): Promise<RawPlace[]> {
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": serverKey(),
      "X-Goog-FieldMask": FIELDS,
    },
    body: JSON.stringify({
      textQuery: input.textQuery,
      includedType: input.includedType,
      locationRestriction: { rectangle: input.rect },
      pageSize: 20,
      regionCode: "MY",
      languageCode: "en",
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new GoogleError(`Places search failed (${res.status}): ${await res.text()}`, res.status);
  const json = (await res.json()) as { places?: RawPlace[] };
  return json.places ?? [];
}

/**
 * Routes API Compute Route Matrix, DRIVE + TRAFFIC_AWARE (Route Matrix Pro).
 * Returns seconds[originIndex][destIndex], null where no route.
 */
export async function routeMatrix(origins: LatLng[], destinations: LatLng[], departAt: Date | null) {
  const wp = (p: LatLng) => ({ waypoint: { location: { latLng: { latitude: p.lat, longitude: p.lng } } } });
  const body: Record<string, unknown> = {
    origins: origins.map(wp),
    destinations: destinations.map(wp),
    travelMode: "DRIVE",
    routingPreference: "TRAFFIC_AWARE",
  };
  if (departAt && departAt.getTime() > Date.now() + 60_000) body.departureTime = departAt.toISOString();

  const res = await fetch("https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": serverKey(),
      "X-Goog-FieldMask": "originIndex,destinationIndex,duration,condition",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new GoogleError(`Route matrix failed (${res.status}): ${await res.text()}`, res.status);
  const rows = (await res.json()) as {
    originIndex?: number;
    destinationIndex?: number;
    duration?: string;
    condition?: string;
  }[];
  const out: (number | null)[][] = origins.map(() => destinations.map(() => null));
  for (const r of rows) {
    const o = r.originIndex ?? 0;
    const d = r.destinationIndex ?? 0;
    if (r.condition === "ROUTE_EXISTS" && r.duration) out[o][d] = parseInt(r.duration, 10);
  }
  return out;
}

/** Resolve a photo resource name to a short-lived googleusercontent URL (Place Photos SKU). */
export async function photoUri(name: string, maxWidthPx = 480): Promise<string> {
  const url = new URL(`https://places.googleapis.com/v1/${name}/media`);
  url.searchParams.set("maxWidthPx", String(maxWidthPx));
  url.searchParams.set("skipHttpRedirect", "true");
  const res = await fetch(url, { headers: { "X-Goog-Api-Key": serverKey() }, cache: "no-store" });
  if (!res.ok) throw new GoogleError(`Photo failed (${res.status})`, res.status);
  const json = (await res.json()) as { photoUri?: string };
  if (!json.photoUri) throw new GoogleError("Photo missing", 502);
  return json.photoUri;
}
