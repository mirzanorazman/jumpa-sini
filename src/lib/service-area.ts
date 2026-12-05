import type { LatLng } from "./types";

/**
 * Selangor's outline, which also encloses Kuala Lumpur and Putrajaya.
 * [lat, lng] rings: the mainland first, then the coastal islands (Pulau Ketam, Pulau Indah…).
 *
 * Simplified (Douglas–Peucker, ~1 km) from the geoBoundaries gbOpen MYS ADM1 dataset
 * (CC BY 4.0, https://www.geoboundaries.org). Checked against the full-resolution
 * boundary: with EDGE_SLACK_KM below, no point inside Selangor/KL/Putrajaya is rejected.
 */
const RINGS: [number, number][][] = [
  [
    [3.869, 100.931], [3.846, 100.819], [3.785, 100.814], [3.769, 100.871], [3.725, 100.917], [3.676, 100.94],
    [3.67, 100.977], [3.619, 101.038], [3.481, 101.104], [3.391, 101.176], [3.348, 101.192], [3.332, 101.23],
    [3.253, 101.299], [3.112, 101.318], [3.073, 101.36], [3.001, 101.364], [2.996, 101.393], [2.926, 101.358],
    [2.922, 101.339], [2.895, 101.35], [2.911, 101.32], [2.877, 101.288], [2.838, 101.293], [2.805, 101.41],
    [2.688, 101.48], [2.595, 101.712], [2.609, 101.704], [2.619, 101.73], [2.636, 101.725], [2.655, 101.747],
    [2.673, 101.74], [2.703, 101.762], [2.869, 101.751], [2.867, 101.883], [3.017, 101.943], [3.035, 101.971],
    [3.113, 101.95], [3.139, 101.966], [3.184, 101.942], [3.214, 101.952], [3.249, 101.937], [3.291, 101.829],
    [3.372, 101.759], [3.425, 101.793], [3.508, 101.763], [3.547, 101.787], [3.549, 101.807], [3.605, 101.816],
    [3.709, 101.741], [3.71, 101.686], [3.772, 101.625], [3.77, 101.581], [3.72, 101.578], [3.677, 101.519],
    [3.716, 101.46], [3.753, 101.441], [3.771, 101.387], [3.802, 101.374], [3.803, 101.357], [3.786, 101.327],
    [3.692, 101.34], [3.668, 101.264], [3.683, 101.245], [3.718, 101.25], [3.708, 101.213], [3.728, 101.198],
    [3.71, 101.175], [3.731, 101.191], [3.728, 101.17], [3.749, 101.167], [3.725, 101.164], [3.745, 101.155],
    [3.728, 101.154], [3.734, 101.135], [3.747, 101.145], [3.764, 101.133], [3.736, 101.122], [3.747, 101.109],
    [3.734, 101.107], [3.745, 101.097], [3.729, 101.076], [3.759, 101.074], [3.752, 101.102], [3.783, 101.09],
    [3.754, 101.057], [3.796, 101.059], [3.782, 101.028], [3.806, 101.024], [3.801, 100.995], [3.772, 100.983],
    [3.772, 100.966], [3.793, 100.959], [3.816, 100.979], [3.832, 100.94], [3.866, 100.945],
  ],
  [
    [2.899, 101.279], [2.884, 101.285], [2.915, 101.321], [2.897, 101.348], [2.927, 101.337], [2.991, 101.39],
    [2.995, 101.355], [2.978, 101.327],
  ],
  [
    [3.019, 101.25], [3.04, 101.279], [3.057, 101.268], [3.05, 101.24], [3.007, 101.21],
  ],
  [
    [2.998, 101.276], [2.953, 101.263], [2.998, 101.335], [3.064, 101.334], [3.063, 101.304],
  ],
  [
    [2.908, 101.25], [2.966, 101.254], [2.946, 101.23], [2.904, 101.235],
  ],
  [
    [2.993, 101.25], [3.016, 101.26], [3.004, 101.224], [2.95, 101.2],
  ],
  [
    [2.978, 101.306], [2.949, 101.264], [2.917, 101.266],
  ],
];

/** Box around the outline, for restricting place search and map panning. */
export const SERVICE_BOUNDS = { south: 2.55, west: 100.78, north: 3.9, east: 102.0 };

/** Slack past the outline, so border towns and GPS drift aren't turned away. */
const EDGE_SLACK_KM = 1;

export const OUTSIDE_SERVICE_AREA = "That's outside Selangor / KL. Pick somewhere in the Klang Valley.";

/** Is this point in Selangor, Kuala Lumpur or Putrajaya (within ~1 km of the border)? */
export function inServiceArea(p: LatLng): boolean {
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return false;
  return RINGS.some((r) => insideRing(p, r) || nearRing(p, r, EDGE_SLACK_KM));
}

function insideRing({ lat, lng }: LatLng, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function nearRing(p: LatLng, ring: [number, number][], km: number): boolean {
  // Local flat projection: fine at this scale, and far-away points fail the bbox test first.
  const ky = 111.32;
  const kx = ky * Math.cos((p.lat * Math.PI) / 180);
  for (let i = 0; i < ring.length; i++) {
    const [ay, ax] = ring[i];
    const [by, bx] = ring[(i + 1) % ring.length];
    const dx = (bx - ax) * kx;
    const dy = (by - ay) * ky;
    const px = (p.lng - ax) * kx;
    const py = (p.lat - ay) * ky;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / len)) : 0;
    if (Math.hypot(px - t * dx, py - t * dy) <= km) return true;
  }
  return false;
}
