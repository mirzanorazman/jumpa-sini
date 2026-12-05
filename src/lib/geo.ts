import type { LatLng } from "./types";

const GRID = 0.005; // ≈ 550 m in KL

/** Snap to a ~500 m grid so we never store anyone's exact location. */
export function roundLocation(p: LatLng): LatLng {
  const snap = (v: number) => Number((Math.round(v / GRID) * GRID).toFixed(4));
  return { lat: snap(p.lat), lng: snap(p.lng) };
}

export function centroid(points: LatLng[]): LatLng {
  if (points.length === 0) throw new Error("centroid of no points");
  const lat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const lng = points.reduce((s, p) => s + p.lng, 0) / points.length;
  return { lat, lng };
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Bounding rectangle of a circle — Places Text Search only supports rectangle restrictions. */
export function rectAround(c: LatLng, radiusKm: number) {
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.cos((c.lat * Math.PI) / 180));
  return {
    low: { latitude: c.lat - dLat, longitude: c.lng - dLng },
    high: { latitude: c.lat + dLat, longitude: c.lng + dLng },
  };
}

/** Rough driving-time guess used only when the route-matrix budget is exhausted. */
export function estimateDriveSeconds(a: LatLng, b: LatLng): number {
  const km = haversineKm(a, b) * 1.4; // road detour factor
  return Math.round((km / 28) * 3600 + 5 * 60); // ~28 km/h KL average + parking
}
