import { haversineKm } from "./geo";
import type { LatLng } from "./types";

/** Quick picks for "coming from…" — approximate area centres. */
export const AREAS: { name: string; loc: LatLng }[] = [
  { name: "KLCC", loc: { lat: 3.1579, lng: 101.7123 } },
  { name: "Bukit Bintang", loc: { lat: 3.1466, lng: 101.7113 } },
  { name: "Bangsar", loc: { lat: 3.13, lng: 101.672 } },
  { name: "Mont Kiara", loc: { lat: 3.17, lng: 101.652 } },
  { name: "Damansara Utama", loc: { lat: 3.136, lng: 101.62 } },
  { name: "PJ SS2", loc: { lat: 3.118, lng: 101.623 } },
  { name: "Subang Jaya", loc: { lat: 3.056, lng: 101.585 } },
  { name: "Shah Alam", loc: { lat: 3.073, lng: 101.518 } },
  { name: "Klang", loc: { lat: 3.044, lng: 101.445 } },
  { name: "Puchong", loc: { lat: 3.03, lng: 101.62 } },
  { name: "Sri Petaling", loc: { lat: 3.07, lng: 101.69 } },
  { name: "Cheras", loc: { lat: 3.09, lng: 101.74 } },
  { name: "Ampang", loc: { lat: 3.15, lng: 101.76 } },
  { name: "Setapak", loc: { lat: 3.2, lng: 101.72 } },
  { name: "Gombak", loc: { lat: 3.25, lng: 101.7 } },
  { name: "Kepong", loc: { lat: 3.21, lng: 101.64 } },
  { name: "Kajang", loc: { lat: 2.993, lng: 101.788 } },
  { name: "Cyberjaya", loc: { lat: 2.922, lng: 101.655 } },
  { name: "Putrajaya", loc: { lat: 2.926, lng: 101.696 } },
  { name: "Rawang", loc: { lat: 3.32, lng: 101.575 } },
];

/** Name of the closest quick-pick area, e.g. for "Middle point: near Bangsar". */
export function nearestArea(p: LatLng): string {
  let best = AREAS[0];
  let bestKm = Infinity;
  for (const a of AREAS) {
    const km = haversineKm(p, a.loc);
    if (km < bestKm) [best, bestKm] = [a, km];
  }
  return best.name;
}
