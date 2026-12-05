/** Pure geometry and view helpers for the map stage (pins, routes, search animation, results rail). */
import { mins } from "./client";
import type { LatLng, Person, ShortlistPlace } from "./types";

export type Pt = { x: number; y: number };
export type Projector = (p: LatLng) => Pt;

export const PERSON_COLORS = [
  "#2563EB",
  "#0F8A5F",
  "#DB2777",
  "#7C3AED",
  "#0891B2",
  "#CA8A04",
  "#4F46E5",
  "#059669",
  "#C026D3",
  "#64748B",
] as const;

export function personColor(index: number): string {
  return PERSON_COLORS[((index % PERSON_COLORS.length) + PERSON_COLORS.length) % PERSON_COLORS.length];
}

/** Up to two code-point-safe characters for an avatar. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  const chars = words.length >= 2 ? [Array.from(words[0])[0], Array.from(words[1])[0]] : Array.from(words[0]).slice(0, 2);
  return chars.join("").toUpperCase();
}

/** Equirectangular fit of points into a padded box. 0 or 1 distinct points project to the box centre. */
export function fitProjector(
  points: LatLng[],
  box: { width: number; height: number; padTop: number; padBottom: number; padX: number },
): Projector {
  const innerW = Math.max(1, box.width - 2 * box.padX);
  const innerH = Math.max(1, box.height - box.padTop - box.padBottom);
  const centre = { x: box.padX + innerW / 2, y: box.padTop + innerH / 2 };
  if (!points.length) return () => centre;

  const k = Math.cos((points.reduce((s, p) => s + p.lat, 0) / points.length) * (Math.PI / 180));
  const xs = points.map((p) => p.lng * k);
  const ys = points.map((p) => -p.lat);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  if (spanX < 1e-9 && spanY < 1e-9) return () => centre;

  const scale = Math.min(spanX > 1e-9 ? innerW / spanX : Infinity, spanY > 1e-9 ? innerH / spanY : Infinity);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  return (p) => ({ x: centre.x + (p.lng * k - midX) * scale, y: centre.y + (-p.lat - midY) * scale });
}

/** Deterministic PRNG in [0, 1): FNV-1a hash seeding mulberry32. */
export function seededRandom(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r0 = (n: number) => Math.round(n);

/** 3–5 axis-aligned ("street-like") segments from `from` to `to`, stable per seed. */
export function streetPath(from: Pt, to: Pt, seed: string): string {
  const rnd = seededRandom(seed);
  const n = 3 + Math.floor(rnd() * 3);
  const startH = rnd() < 0.5;
  const axis = Array.from({ length: n }, (_, i) => (i % 2 === 0) === startH); // true = horizontal move
  const hCount = axis.filter(Boolean).length;
  const vCount = n - hCount;
  const stops = (count: number, a: number, b: number) =>
    Array.from({ length: count - 1 }, () => rnd())
      .sort((p, q) => p - q)
      .map((f) => a + (b - a) * f)
      .concat(b);
  const xs = stops(hCount, from.x, to.x);
  const ys = stops(vCount, from.y, to.y);
  let x = r0(from.x);
  let y = r0(from.y);
  let d = `M${x} ${y}`;
  for (const h of axis) {
    if (h) x = r0(xs.shift()!);
    else y = r0(ys.shift()!);
    d += ` L${x} ${y}`;
  }
  return d;
}

/** Drops `gap` px from the start of an axis-aligned polyline. Empty when the gap eats it all. */
function trimStart(pts: Pt[], gap: number): Pt[] {
  if (gap <= 0) return pts;
  let left = gap;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const len = Math.abs(b.x - a.x) + Math.abs(b.y - a.y); // legs are axis-aligned
    if (left < len) {
      const t = left / len;
      return [{ x: r0(a.x + (b.x - a.x) * t), y: r0(a.y + (b.y - a.y) * t) }, ...pts.slice(i + 1)];
    }
    left -= len;
  }
  return [];
}

/**
 * Person → place line: to the vertical midpoint, across, then to the place.
 * `gap` skips that many px at the start (the avatar); `endGap` stops that far short of the end (the pin's head).
 */
export function elbowPath(from: Pt, to: Pt, gap = 0, endGap = 0): string {
  const [x0, y0, x1, y1] = [r0(from.x), r0(from.y), r0(to.x), r0(to.y)];
  const ym = Math.round((y0 + y1) / 2);
  if (gap <= 0 && endGap <= 0) return `M${x0} ${y0} L${x0} ${ym} L${x1} ${ym} L${x1} ${y1}`;
  const full: Pt[] = [
    { x: x0, y: y0 },
    { x: x0, y: ym },
    { x: x1, y: ym },
    { x: x1, y: y1 },
  ];
  const pts = trimStart(trimStart(full, gap).reverse(), endGap).reverse();
  if (pts.length < 2) return "";
  return pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
}

export function candidateDots(center: Pt, radius: number, n: number, seed: string): Pt[] {
  const rnd = seededRandom(`dots:${seed}`);
  return Array.from({ length: n }, () => {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * radius * 0.9;
    return { x: center.x + Math.cos(a) * d, y: center.y + Math.sin(a) * d };
  });
}

export type DriveRow = {
  personId: string;
  label: string;
  color: string;
  seconds: number | null;
  text: string;
  pct: number;
  longest: boolean;
};

export function driveRows(place: ShortlistPlace, people: Person[], myId: string, maxSeconds: number): DriveRow[] {
  const secs = people.map((p) => place.travel[p.id] ?? null);
  const known = secs.filter((s): s is number => s != null);
  const worst = known.length ? Math.max(...known) : null;
  return people.map((p, i) => {
    const s = secs[i];
    return {
      personId: p.id,
      label: p.id === myId ? "You" : p.name,
      color: personColor(i),
      seconds: s,
      text: s == null ? "–" : `${place.estimated ? "~" : ""}${mins(s)}`,
      pct: s == null ? 0 : Math.min(100, Math.round((s / Math.max(1, maxSeconds)) * 100)),
      longest: people.length >= 2 && s != null && s === worst,
    };
  });
}

export function maxTravel(shortlist: ShortlistPlace[]): number {
  let m = 1;
  for (const p of shortlist) for (const s of Object.values(p.travel)) if (s != null && s > m) m = s;
  return m;
}

export function resolveSelected(shortlist: ShortlistPlace[], selectedId: string | null): string | null {
  if (!shortlist.length) return null;
  return shortlist.some((p) => p.placeId === selectedId) ? selectedId : shortlist[0].placeId;
}

export function remainingDelay(startedAt: number, now: number, minMs = 1600): number {
  return Math.max(0, minMs - (now - startedAt));
}
