import { describe, expect, it } from "vitest";
import { MAX_PEOPLE, MAX_PLANS, MAX_SEARCHES, Plans } from "../plans";
import { LIMITS, RateLimitError } from "../ratelimit";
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

    const searched = await plans.search(plan.id, creator, deps());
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
    const { shortlist } = await plans.search(plan.id, creator, deps());
    const pick = shortlist[4].placeId;
    await plans.vote(plan.id, friend, pick, true);
    expect((await plans.view(plan.id, friend)).status).toBe("open");
    advance(7 * 3600_000); // 12:00 MYT → 19:00 MYT, past the 18:30 deadline
    const v = await plans.view(plan.id, friend);
    expect(v.status).toBe("locked");
    expect(v.lockedPlaceId).toBe(pick);
  });

  it("lets the creator unlock before the deadline to add people and search again", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    const { shortlist } = await plans.search(plan.id, creator, deps());
    await plans.vote(plan.id, friend, shortlist[2].placeId, true);
    await plans.lock(plan.id, creator);

    await expect(plans.unlock(plan.id, friend)).rejects.toThrow(/creator/);
    const reopened = await plans.unlock(plan.id, creator);
    expect(reopened.status).toBe("open");
    expect(reopened.lockedPlaceId).toBeNull();

    const v = await plans.view(plan.id, friend);
    expect(v.shortlist).toHaveLength(shortlist.length); // shortlist kept
    expect(v.votes[shortlist[2].placeId]).toEqual([friend.deviceId]); // votes kept
    await plans.addPerson(plan.id, creator, { name: "Ali", loc: { lat: 3.2, lng: 101.6 }, label: "", self: false });
    await plans.search(plan.id, creator, deps());
    expect((await plans.unlock(plan.id, creator)).status).toBe("open"); // no-op when already open
  });

  it("won't unlock once the deadline has passed", async () => {
    const { plans, advance } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    await plans.search(plan.id, creator, deps());
    await plans.lock(plan.id, creator);
    advance(7 * 3600_000); // past the 18:30 MYT deadline
    await expect(plans.unlock(plan.id, creator)).rejects.toThrow(/deadline/);
    expect((await plans.view(plan.id, friend)).status).toBe("locked");
  });

  it("hides plans whose day has already passed from the list (KL time)", async () => {
    const { plans, advance } = setup(new Date("2026-12-04T04:00:00Z"));
    const old = await newPlan(plans); // Dec 4, 7:30 pm
    const mk = (date: string, time: string) =>
      plans.create({ meal: "lunch", date, time, kind: "restaurant", cuisine: "any", includeNonHalal: false }, creator);
    const today = await mk("2026-12-05", "08:00"); // earlier today by the time we list
    const tomorrow = await mk("2026-12-06", "12:30");

    expect((await plans.list()).map((p) => p.id)).toEqual([old.id, today.id, tomorrow.id]);
    // now 2026-12-05 6 pm KL: Dec 4 is gone, today's earlier meal stays
    advance(30 * 3600_000);
    const ids = (await plans.list()).map((p) => p.id);
    expect(ids).not.toContain(old.id);
    expect(ids).toContain(today.id);
    expect(ids).toContain(tomorrow.id);
    // the plan itself still opens by link
    expect((await plans.view(old.id, creator)).id).toBe(old.id);
  });

  it("lets the creator change where and craving, which clears the shortlist and votes", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    const { shortlist } = await plans.search(plan.id, creator, deps());
    await plans.vote(plan.id, friend, shortlist[0].placeId, true);

    const settings = { kind: "cafe" as const, cuisine: "western", includeNonHalal: true };
    await expect(plans.editPlan(plan.id, friend, settings)).rejects.toThrow(/creator/);
    await expect(plans.editPlan(plan.id, creator, { ...settings, cuisine: "nope" })).rejects.toThrow(/craving/i);

    const edited = await plans.editPlan(plan.id, creator, settings);
    expect(edited).toMatchObject({ kind: "cafe", cuisine: "western", includeNonHalal: false }); // halal switch is restaurant-only
    expect(edited.shortlist).toEqual([]);
    expect(edited.searchCount).toBe(1); // not reset

    const v = await plans.view(plan.id, friend);
    expect(v.people).toHaveLength(1); // people stay
    expect(v.votes).toEqual({});
    expect(v.shortlist).toEqual([]);
  });

  it("leaves the shortlist alone when nothing actually changed", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    await plans.search(plan.id, creator, deps());
    const same = await plans.editPlan(plan.id, creator, { kind: "restaurant", cuisine: "any", includeNonHalal: false });
    expect(same.shortlist).toHaveLength(8);
  });

  it("won't change settings on a locked plan, or when no searches are left to redo results", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    for (let i = 0; i < MAX_SEARCHES; i++) await plans.search(plan.id, creator, deps());
    const cafe = { kind: "cafe" as const, cuisine: "any", includeNonHalal: false };
    await expect(plans.editPlan(plan.id, creator, cafe)).rejects.toThrow(/searches left/);
    await plans.lock(plan.id, creator);
    await expect(plans.editPlan(plan.id, creator, cafe)).rejects.toThrow(/locked/);
  });

  it("throws away a search whose settings changed while it ran", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    const slow = {
      ...deps(),
      textSearch: async () => {
        await plans.editPlan(plan.id, creator, { kind: "cafe", cuisine: "any", includeNonHalal: false });
        return raw(12);
      },
    };
    await expect(plans.search(plan.id, creator, slow)).rejects.toThrow(/changed/);
    const v = await plans.view(plan.id, friend);
    expect(v.shortlist).toEqual([]);
    expect(v.searchCount).toBe(0);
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
    await plans.search(plan.id, creator, deps(12));
    const v1 = await plans.view(plan.id, friend);
    const kept = v1.shortlist[0].placeId;
    await plans.vote(plan.id, friend, kept, true);
    // Someone joins (new midpoint → not a cache hit); new results don't include the voted place.
    await plans.addPerson(plan.id, creator, { loc: { lat: 3.2, lng: 101.7 }, label: "", self: true });
    await plans.search(plan.id, creator, { ...deps(3), textSearch: async () => raw(3).map((p) => ({ ...p, id: `q${p.id}` })) });
    const v2 = await plans.view(plan.id, friend);
    expect(Object.keys(v2.votes)).toHaveLength(0);
    for (let i = 2; i < MAX_SEARCHES; i++) await plans.search(plan.id, creator, deps());
    await expect(plans.search(plan.id, creator, deps())).rejects.toThrow(/Max/);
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

describe("Plans abuse limits", () => {
  const input = { meal: "dinner", date: "2026-12-04", time: "19:30", kind: "restaurant", cuisine: "any", includeNonHalal: false } as const;
  const device = (i: number) => ({ deviceId: `dev-${i}`, name: `D${i}`, pv: "", iat: 0 });

  it("limits plan creation per device per hour", async () => {
    const { plans, advance } = setup();
    for (let i = 0; i < LIMITS.createPlan.max; i++) await plans.create(input, creator);
    await expect(plans.create(input, creator)).rejects.toBeInstanceOf(RateLimitError);
    await plans.create(input, friend); // other people unaffected
    advance(3600_000);
    await plans.create(input, creator);
  });

  it("caps open plans for the whole group, and frees slots as plans expire", async () => {
    const { plans, advance } = setup();
    for (let i = 0; i < MAX_PLANS; i++) await plans.create(input, device(i));
    await expect(plans.create(input, device(999))).rejects.toThrow(/Delete an old one/);
    advance(3 * 24 * 3600_000); // all expired
    await plans.create({ ...input, date: "2026-12-08" }, device(999));
  });

  it("limits searches per device across plans", async () => {
    const { plans } = setup();
    const n = Math.ceil(LIMITS.search.max / MAX_SEARCHES) + 1;
    let blocked = false;
    for (let p = 0; p < n && !blocked; p++) {
      const plan = await plans.create(input, device(p));
      await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
      for (let i = 0; i < MAX_SEARCHES; i++) {
        try {
          await plans.search(plan.id, friend, deps());
        } catch (e) {
          expect(e).toBeInstanceOf(RateLimitError);
          blocked = true;
          break;
        }
      }
    }
    expect(blocked).toBe(true);
  });

  it("only knows photos that are on the plan's shortlist", async () => {
    const { plans } = setup();
    const plan = await newPlan(plans);
    await plans.addPerson(plan.id, friend, { loc: { lat: 3.1, lng: 101.6 }, label: "", self: true });
    const withPhoto = async () =>
      raw(12).map((p) => ({ ...p, photos: [{ name: `places/${p.id}/photos/ph1` }] }));
    await plans.search(plan.id, creator, { ...deps(), textSearch: withPhoto });
    const { shortlist } = await plans.view(plan.id, friend);
    expect(await plans.hasPhoto(plan.id, shortlist[0].photo!.name)).toBe(true);
    expect(await plans.hasPhoto(plan.id, "places/made-up/photos/x")).toBe(false);
    await expect(plans.hasPhoto("nope", "places/a/photos/b")).rejects.toThrow(/expired/);
  });
});
