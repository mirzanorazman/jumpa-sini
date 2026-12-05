import { describe, expect, it } from "vitest";
import { MAX_PEOPLE, MAX_SEARCHES, Plans } from "../plans";
import { MemoryStore } from "../store";
import type { RawPlace } from "../types";

const creator = { deviceId: "dev-creator", name: "Haikal", pv: "", iat: 0 };
const friend = { deviceId: "dev-friend", name: "Siti", pv: "", iat: 0 };

function setup(start = new Date("2026-12-04T04:00:00Z")) {
  let now = start;
  const store = new MemoryStore(() => now.getTime());
  const plans = new Plans(store, () => now);
  return { plans, store, advance: (ms: number) => (now = new Date(now.getTime() + ms)) };
}

const allDay = { periods: [{ open: { day: 0, hour: 0, minute: 0 } }] };
const raw = (n: number): RawPlace[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    displayName: { text: `Place ${i}` },
    location: { latitude: 3.1 + i * 0.001, longitude: 101.6 },
    types: ["restaurant"],
    businessStatus: "OPERATIONAL",
    rating: 4,
    userRatingCount: 100,
    regularOpeningHours: allDay,
  }));

const deps = (n = 12) => ({
  textSearch: async () => raw(n),
  routeMatrix: async (o: unknown[], d: unknown[]) => o.map(() => d.map((_, j) => 600 + j * 30)),
});

async function newPlan(plans: Plans) {
  return plans.create(
    { meal: "dinner", date: "2026-12-04", time: "19:30", kind: "restaurant", cuisine: "any", includeNonHalal: false },
    creator,
  );
}

describe("Plans", () => {
  it("runs the whole flow: join, search, vote, lock", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, creator, { loc: { lat: 3.1391, lng: 101.6869 }, label: "KLCC", self: true });
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.07, lng: 101.52 }, label: "Shah Alam", self: true });
    await plans.addPerson(plan.id, creator, { name: "Ali", loc: { lat: 3.2, lng: 101.6 }, label: "Kepong", self: false });

    const searched = await plans.search(plan.id, deps());
    expect(searched.shortlist).toHaveLength(8);
    const [first, , third] = searched.shortlist.map((s) => s.placeId);

    await plans.vote(plan.id, friend, third, true);
    await plans.vote(plan.id, creator, third, true);
    await plans.vote(plan.id, creator, first, true);

    const v = await plans.view(plan.id, friend);
    expect(v.people).toHaveLength(3);
    expect(v.people.find((p) => p.name === "Haikal")?.loc).toEqual({ lat: 3.14, lng: 101.685 }); // rounded
    expect(v.votes[third]).toHaveLength(2);
    expect(v.you.isCreator).toBe(false);

    await expect(plans.lock(plan.id, friend)).rejects.toThrow(/creator/);
    const locked = await plans.lock(plan.id, creator);
    expect(locked.lockedPlaceId).toBe(third);
    await expect(plans.vote(plan.id, friend, first, true)).rejects.toThrow(/closed/);
  });

  it("auto-locks at the deadline (1 h before the meal)", async () => {
    const { plans, advance } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    const { shortlist } = await plans.search(plan.id, deps());
    const pick = shortlist[4].placeId;
    await plans.vote(plan.id, friend, pick, true);
    expect((await plans.view(plan.id, friend)).status).toBe("open");
    advance(7 * 3600_000); // 12:00 MYT → 19:00 MYT, past the 18:30 deadline
    const v = await plans.view(plan.id, friend);
    expect(v.status).toBe("locked");
    expect(v.lockedPlaceId).toBe(pick);
  });

  it("only lets the creator add other people, and caps at 10", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await expect(
      plans.addPerson(plan.id, friend, { name: "Ali", loc: { lat: 3.05, lng: 101.6 }, label: "", self: false }),
    ).rejects.toThrow(/creator/);
    for (let i = 0; i < MAX_PEOPLE; i++) {
      await plans.addPerson(plan.id, creator, { name: `P${i}`, loc: { lat: 3.05, lng: 101.6 }, label: "", self: false });
    }
    await expect(
      plans.addPerson(plan.id, friend, { loc: { lat: 3.05, lng: 101.6 }, label: "", self: true }),
    ).rejects.toThrow(/Max/);
  });

  it("refuses locations outside Selangor / KL", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await expect(
      plans.addPerson(plan.id, friend, { loc: { lat: 6.44, lng: 100.2 }, label: "Kangar", self: true }),
    ).rejects.toThrow(/outside Selangor/);
    const v = await plans.view(plan.id, friend);
    expect(v.people).toHaveLength(0);
  });

  it("re-adding yourself replaces your location instead of duplicating", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.05, lng: 101.6 }, label: "A", self: true });
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.2, lng: 101.6 }, label: "B", self: true });
    const v = await plans.view(plan.id, friend);
    expect(v.people).toHaveLength(1);
    expect(v.people[0].label).toBe("B");
  });

  it("drops votes for places that fall off a re-run shortlist, and caps searches", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    await plans.search(plan.id, deps(12));
    const v1 = await plans.view(plan.id, friend);
    const kept = v1.shortlist[0].placeId;
    await plans.vote(plan.id, friend, kept, true);
    // Someone joins (new midpoint → not a cache hit); new results don't include the voted place.
    await plans.addPerson(plan.id, creator, { loc: { lat: 3.2, lng: 101.7 }, label: "", self: true });
    await plans.search(plan.id, { ...deps(3), textSearch: async () => raw(3).map((p) => ({ ...p, id: `q${p.id}` })) });
    const v2 = await plans.view(plan.id, friend);
    expect(Object.keys(v2.votes)).toHaveLength(0);
    for (let i = 2; i < MAX_SEARCHES; i++) await plans.search(plan.id, deps());
    await expect(plans.search(plan.id, deps())).rejects.toThrow(/Max/);
  });

  it("expires plans 2 days after the meal and drops them from the list", async () => {
    const { plans, advance } = setup();
    const plan = await newPlan(plans);
    expect(await plans.list()).toHaveLength(1);
    advance(3 * 24 * 3600_000);
    expect(await plans.list()).toHaveLength(0);
    await expect(plans.view(plan.id, friend)).rejects.toThrow(/expired/);
  });

  it("rejects plans in the past", async () => {
    const { plans } = setup();
    await expect(
      plans.create(
        { meal: "breakfast", date: "2026-12-03", time: "08:30", kind: "cafe", cuisine: "any", includeNonHalal: false },
        creator,
      ),
    ).rejects.toThrow(/passed/);
  });
});
