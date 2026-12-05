import { tryConsume } from "./budget";
import { preRank, rankByFairness } from "./fairness";
import { centroid, estimateDriveSeconds, haversineKm, rectAround } from "./geo";
import { looksNonHalal } from "./halal";
import { isOpenAt } from "./hours";
import { CUISINES } from "./meals";
import type { Store } from "./store";
import type { Kind, LatLng, Person, Plan, RawPlace, ShortlistPlace } from "./types";

export const SHORTLIST_SIZE = 8;
export const MATRIX_CANDIDATES = 10;
export const RADII_KM = [3, 6, 10];
export const MIN_REVIEWS = 20;

export type SearchDeps = {
  store: Store;
  textSearch: (input: {
    textQuery: string;
    includedType: string;
    rect: ReturnType<typeof rectAround>;
  }) => Promise<RawPlace[]>;
  routeMatrix: (origins: LatLng[], dests: LatLng[], departAt: Date | null) => Promise<(number | null)[][]>;
  now?: () => Date;
};

export class SearchBudgetError extends Error {}

export function buildQuery(kind: Kind, cuisine: string, includeNonHalal: boolean): string {
  const term = CUISINES.find((c) => c.key === cuisine)?.term ?? "";
  if (kind === "cafe") return [term, "cafe"].filter(Boolean).join(" ");
  return [includeNonHalal ? "" : "halal", term, "restaurant"].filter(Boolean).join(" ");
}

const CAFE_TYPES = new Set(["cafe", "coffee_shop", "tea_house", "bakery", "dessert_shop", "cafeteria", "juice_shop"]);

export function matchesKind(p: RawPlace, kind: Kind): boolean {
  const types = p.types ?? [];
  if (kind === "cafe") return types.some((t) => CAFE_TYPES.has(t));
  return types.some((t) => t === "restaurant" || t.endsWith("_restaurant") || t === "food_court");
}

const PRICE: Record<string, number> = {
  PRICE_LEVEL_FREE: 0,
  PRICE_LEVEL_INEXPENSIVE: 1,
  PRICE_LEVEL_MODERATE: 2,
  PRICE_LEVEL_EXPENSIVE: 3,
  PRICE_LEVEL_VERY_EXPENSIVE: 4,
};

export function toShortlistPlace(p: RawPlace, mealAt: Date): ShortlistPlace | null {
  if (!p.location || !p.displayName?.text) return null;
  const photo = p.photos?.[0];
  return {
    placeId: p.id,
    name: p.displayName.text,
    area: p.shortFormattedAddress ?? p.formattedAddress ?? "",
    loc: { lat: p.location.latitude, lng: p.location.longitude },
    rating: p.rating ?? null,
    reviews: p.userRatingCount ?? 0,
    priceLevel: p.priceLevel ? (PRICE[p.priceLevel] ?? null) : null,
    openAtMeal: isOpenAt(p.regularOpeningHours?.periods, mealAt),
    mapsUrl: p.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${p.id}`,
    photo: photo
      ? {
          name: photo.name,
          author: photo.authorAttributions?.[0]?.displayName,
          authorUri: photo.authorAttributions?.[0]?.uri,
        }
      : null,
    travel: {},
    estimated: false,
  };
}

/** All the filters from the spec, applied to raw Places results. */
export function filterPlaces(
  places: RawPlace[],
  opts: { kind: Kind; includeNonHalal: boolean; mealAt: Date },
): ShortlistPlace[] {
  const out: ShortlistPlace[] = [];
  const seen = new Set<string>();
  for (const p of places) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    if (p.businessStatus && p.businessStatus !== "OPERATIONAL") continue;
    if (!matchesKind(p, opts.kind)) continue;
    if ((p.userRatingCount ?? 0) < MIN_REVIEWS) continue;
    const sp = toShortlistPlace(p, opts.mealAt);
    if (!sp) continue;
    if (sp.openAtMeal === false) continue;
    const halalExempt = opts.kind === "restaurant" && opts.includeNonHalal;
    if (!halalExempt && looksNonHalal({ name: sp.name, types: p.types, primaryType: p.primaryType })) continue;
    out.push(sp);
  }
  // Places with listed hours that are open beat "hours not listed".
  return out.sort((a, b) => Number(b.openAtMeal === true) - Number(a.openAtMeal === true));
}

async function cachedTextSearch(deps: SearchDeps, input: Parameters<SearchDeps["textSearch"]>[0]) {
  const key = `cache:ts:${input.includedType}:${input.textQuery}:${[
    input.rect.low.latitude,
    input.rect.low.longitude,
    input.rect.high.latitude,
    input.rect.high.longitude,
  ]
    .map((n) => n.toFixed(3))
    .join(",")}`;
  const hit = await deps.store.get<RawPlace[]>(key);
  if (hit) return hit;
  if (!(await tryConsume(deps.store, "textSearch", 1, deps.now?.()))) {
    throw new SearchBudgetError("We've hit this month's free search limit. Try again tomorrow.");
  }
  const res = await deps.textSearch(input);
  await deps.store.set(key, res, 24 * 3600);
  return res;
}

/** Full pipeline: midpoint → search (widening) → filter → pre-rank → drive times → fairness → top 8. */
export async function findPlaces(
  plan: Pick<Plan, "kind" | "cuisine" | "includeNonHalal" | "mealAt">,
  people: Person[],
  deps: SearchDeps,
): Promise<{ shortlist: ShortlistPlace[]; note: string | null }> {
  if (people.length === 0) throw new Error("Add at least one person first.");
  const mid = centroid(people.map((p) => p.loc));
  const mealAt = new Date(plan.mealAt);
  const textQuery = buildQuery(plan.kind, plan.cuisine, plan.includeNonHalal);
  const includedType = plan.kind === "cafe" ? "cafe" : "restaurant";

  let pool: ShortlistPlace[] = [];
  let usedRadius = RADII_KM[0];
  for (const r of RADII_KM) {
    usedRadius = r;
    const raw = await cachedTextSearch(deps, { textQuery, includedType, rect: rectAround(mid, r) });
    const filtered = filterPlaces(raw, { kind: plan.kind, includeNonHalal: plan.includeNonHalal, mealAt });
    const byId = new Map(pool.map((p) => [p.placeId, p]));
    for (const p of filtered) byId.set(p.placeId, p);
    // Keep only places actually inside the circle (the rectangle's corners overshoot).
    pool = [...byId.values()].filter((p) => haversineKm(mid, p.loc) <= r * 1.05);
    if (pool.length >= SHORTLIST_SIZE) break;
  }

  if (pool.length === 0) return { shortlist: [], note: `Nothing matched within ${usedRadius} km of the midpoint.` };

  const cands = preRank(pool, mid, MATRIX_CANDIDATES);
  const personIds = people.map((p) => p.id);
  const elements = people.length * cands.length;
  let estimated = false;

  if (await tryConsume(deps.store, "matrixElements", elements, deps.now?.())) {
    const departAt = new Date(mealAt.getTime() - 30 * 60_000);
    try {
      const m = await deps.routeMatrix(
        people.map((p) => p.loc),
        cands.map((c) => c.loc),
        departAt,
      );
      cands.forEach((c, j) => {
        c.travel = Object.fromEntries(people.map((p, i) => [p.id, m[i]?.[j] ?? null]));
      });
    } catch (e) {
      console.error(e);
      estimated = true;
    }
  } else {
    estimated = true;
  }

  if (estimated) {
    cands.forEach((c) => {
      c.travel = Object.fromEntries(people.map((p) => [p.id, estimateDriveSeconds(p.loc, c.loc)]));
      c.estimated = true;
    });
  }

  const shortlist = rankByFairness(cands, personIds).slice(0, SHORTLIST_SIZE);
  const notes: string[] = [];
  if (usedRadius > RADII_KM[0]) notes.push(`Widened search to ${usedRadius} km.`);
  if (estimated) notes.push("Drive times are straight-line estimates (traffic data unavailable).");
  return { shortlist, note: notes.join(" ") || null };
}
