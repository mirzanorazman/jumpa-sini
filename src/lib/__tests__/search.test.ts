import { describe, expect, it, vi } from "vitest";
import { MONTHLY_LIMITS, tryConsume } from "../budget";
import { mytToDate } from "../meals";
import { buildQuery, findPlaces } from "../search";
import { MemoryStore } from "../store";
import type { Person, RawPlace } from "../types";

const mealAt = mytToDate("2026-12-04", "19:30").toISOString(); // Friday dinner
const openEvening = { periods: [{ open: { day: 5, hour: 17, minute: 0 }, close: { day: 5, hour: 23, minute: 0 } }] };
const lunchOnly = { periods: [{ open: { day: 5, hour: 11, minute: 0 }, close: { day: 5, hour: 15, minute: 0 } }] };

function place(id: string, over: Partial<RawPlace> = {}): RawPlace {
  return {
    id,
    displayName: { text: `Place ${id}` },
    location: { latitude: 3.1 + Number(id.replace(/\D/g, "") || 0) * 0.001, longitude: 101.6 },
    types: ["restaurant", "food"],
    businessStatus: "OPERATIONAL",
    rating: 4.2,
    userRatingCount: 300,
    regularOpeningHours: openEvening,
    ...over,
  };
}

const people: Person[] = [
  { id: "a", name: "Ali", loc: { lat: 3.08, lng: 101.58 }, label: "", addedBy: "a" },
  { id: "b", name: "Siti", loc: { lat: 3.12, lng: 101.62 }, label: "", addedBy: "b" },
];

const plan = { kind: "restaurant" as const, cuisine: "any", includeNonHalal: false, mealAt };

describe("buildQuery", () => {
  it("adds halal for restaurants unless overridden; never for cafes", () => {
    expect(buildQuery("restaurant", "chinese", false)).toBe("halal chinese restaurant");
    expect(buildQuery("restaurant", "chinese", true)).toBe("chinese restaurant");
    expect(buildQuery("cafe", "any", false)).toBe("cafe");
    expect(buildQuery("cafe", "korean", false)).toBe("korean cafe");
    expect(buildQuery("cafe", "desserts", false)).toBe("dessert cafe");
  });
});

describe("findPlaces", () => {
  it("filters, ranks by fairness, and keeps 8", async () => {
    const raw = [
      ...Array.from({ length: 12 }, (_, i) => place(`p${i}`)),
      place("closed", { regularOpeningHours: lunchOnly }),
      place("pork", { displayName: { text: "Char Siu Heaven" } }),
      place("tiny", { userRatingCount: 3 }),
      place("shut", { businessStatus: "CLOSED_PERMANENTLY" }),
      place("shop", { types: ["store"] }),
    ];
    const textSearch = vi.fn().mockResolvedValue(raw);
    const routeMatrix = vi.fn(async (o: unknown[], d: unknown[]) =>
      o.map((_, i) => d.map((_, j) => (i === 0 ? 600 + j * 60 : 1800 - j * 60))),
    );
    const { shortlist, note } = await findPlaces(plan, people, {
      store: new MemoryStore(),
      textSearch,
      routeMatrix,
    });
    expect(shortlist).toHaveLength(8);
    const ids = shortlist.map((s) => s.placeId);
    for (const bad of ["closed", "pork", "tiny", "shut", "shop"]) expect(ids).not.toContain(bad);
    expect(routeMatrix).toHaveBeenCalledOnce();
    expect(routeMatrix.mock.calls[0][1]).toHaveLength(10); // 10 candidates priced
    // Ranked by worst case: Siti's time shrinks with j while Ali's grows → middle-ish wins.
    const worst = shortlist.map((s) => Math.max(...Object.values(s.travel).map((v) => v ?? Infinity)));
    expect([...worst].sort((x, y) => x - y)).toEqual(worst);
    expect(note).toBeNull();
    expect(textSearch.mock.calls[0][0].textQuery).toBe("halal restaurant");
  });

  it("widens the radius when too few places match", async () => {
    const textSearch = vi
      .fn()
      .mockResolvedValueOnce([place("p1"), place("p2")])
      .mockResolvedValueOnce(Array.from({ length: 9 }, (_, i) => place(`p${i}`)));
    const { shortlist, note } = await findPlaces(plan, people, {
      store: new MemoryStore(),
      textSearch,
      routeMatrix: async (o, d) => o.map(() => d.map(() => 900)),
    });
    expect(textSearch).toHaveBeenCalledTimes(2);
    expect(shortlist.length).toBe(8);
    expect(note).toContain("6 km");
  });

  it("caches identical searches for 24 h (second run is free)", async () => {
    const store = new MemoryStore();
    const textSearch = vi.fn().mockResolvedValue(Array.from({ length: 9 }, (_, i) => place(`p${i}`)));
    const deps = { store, textSearch, routeMatrix: async (o: unknown[], d: unknown[]) => o.map(() => d.map(() => 900)) };
    await findPlaces(plan, people, deps);
    await findPlaces(plan, people, deps);
    expect(textSearch).toHaveBeenCalledOnce();
  });

  it("falls back to straight-line estimates when the matrix budget is gone", async () => {
    const store = new MemoryStore();
    await tryConsume(store, "matrixElements", Math.ceil(MONTHLY_LIMITS.matrixElements / 10));
    const routeMatrix = vi.fn();
    const { shortlist, note } = await findPlaces(plan, people, {
      store,
      textSearch: async () => Array.from({ length: 9 }, (_, i) => place(`p${i}`)),
      routeMatrix,
    });
    expect(routeMatrix).not.toHaveBeenCalled();
    expect(shortlist[0].estimated).toBe(true);
    expect(note).toContain("estimates");
  });

  it("refuses to search when the monthly text-search budget is gone", async () => {
    const store = new MemoryStore();
    await tryConsume(store, "textSearch", Math.ceil(MONTHLY_LIMITS.textSearch / 10));
    await expect(
      findPlaces(plan, people, { store, textSearch: vi.fn(), routeMatrix: vi.fn() }),
    ).rejects.toThrow(/limit/);
  });
});

describe("tryConsume", () => {
  it("enforces the daily cap and doesn't reserve on failure", async () => {
    const store = new MemoryStore();
    const daily = Math.ceil(MONTHLY_LIMITS.photos / 10);
    expect(await tryConsume(store, "photos", daily)).toBe(true);
    expect(await tryConsume(store, "photos", 1)).toBe(false);
    // next day is fine
    const tomorrow = new Date(Date.now() + 24 * 3600_000);
    expect(await tryConsume(store, "photos", 1, tomorrow)).toBe(true);
  });
});
