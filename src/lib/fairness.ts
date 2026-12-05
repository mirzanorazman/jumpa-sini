import { haversineKm } from "./geo";
import type { LatLng } from "./types";

export type Candidate = {
  placeId: string;
  loc: LatLng;
  rating: number | null;
  reviews: number;
};

/**
 * Cheap pre-ranking before we pay for drive times: good, well-reviewed places close
 * to the midpoint first.
 */
export function preRank<T extends Candidate>(cands: T[], mid: LatLng, keep: number): T[] {
  const score = (c: T) => {
    // Ratings cluster around 3.5–4.8, so measure the margin above "meh" (3.0).
    const quality = Math.max(0.1, (c.rating ?? 3.5) - 3) * Math.log10(c.reviews + 10);
    return quality / (1 + haversineKm(mid, c.loc) / 5);
  };
  return [...cands].sort((a, b) => score(b) - score(a)).slice(0, keep);
}

export type Fairness = { worst: number; total: number };

/** Worst-case and total travel; a missing route counts as unreachable (Infinity). */
export function fairnessOf(travel: Record<string, number | null>, personIds: string[]): Fairness {
  let worst = 0;
  let total = 0;
  for (const id of personIds) {
    const s = travel[id];
    const v = s == null ? Infinity : s;
    worst = Math.max(worst, v);
    total += v;
  }
  return { worst, total };
}

/** Lowest worst-case travel wins; then lowest total; then highest rating. */
export function rankByFairness<T extends { travel: Record<string, number | null>; rating: number | null }>(
  places: T[],
  personIds: string[],
): T[] {
  return [...places].sort((a, b) => compareFairness(a, b, personIds));
}

export function compareFairness(
  a: { travel: Record<string, number | null>; rating: number | null },
  b: { travel: Record<string, number | null>; rating: number | null },
  personIds: string[],
): number {
  const fa = fairnessOf(a.travel, personIds);
  const fb = fairnessOf(b.travel, personIds);
  if (fa.worst !== fb.worst) return fa.worst - fb.worst || 0;
  if (fa.total !== fb.total) return fa.total - fb.total || 0;
  return (b.rating ?? 0) - (a.rating ?? 0);
}

/** Winner = most votes; ties broken by fairness order (index in fairness-ranked shortlist). */
export function pickWinner(
  rankedPlaceIds: string[],
  votes: Record<string, string[]>,
): string | null {
  if (rankedPlaceIds.length === 0) return null;
  let best = rankedPlaceIds[0];
  let bestVotes = votes[best]?.length ?? 0;
  for (const id of rankedPlaceIds) {
    const n = votes[id]?.length ?? 0;
    if (n > bestVotes) {
      best = id;
      bestVotes = n;
    }
  }
  return best;
}
