import { pickWinner } from "./fairness";
import { enforce } from "./ratelimit";
import { roundLocation } from "./geo";
import { CUISINES, defaultDeadline, mytToDate, planTtlSeconds, todayMyt } from "./meals";
import { type SearchDeps, findPlaces } from "./search";
import { OUTSIDE_SERVICE_AREA, inServiceArea } from "./service-area";
import type { Session } from "./session";
import type { Store } from "./store";
import type { Kind, LatLng, Meal, Person, Plan, PlanView } from "./types";

export const MAX_PEOPLE = 10;
export const MAX_SEARCHES = 5;
/** Open plans across the whole group. Keeps storage and the home list bounded. */
export const MAX_PLANS = 30;

export class PlanError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export type PlanSettings = Pick<Plan, "kind" | "cuisine" | "includeNonHalal">;

function sameSettings(a: PlanSettings, b: PlanSettings) {
  return a.kind === b.kind && a.cuisine === b.cuisine && a.includeNonHalal === b.includeNonHalal;
}

const K = {
  index: "plans:index",
  plan: (id: string) => `plan:${id}`,
  people: (id: string) => `plan:${id}:people`,
  votes: (id: string) => `plan:${id}:votes`,
  rev: (id: string) => `plan:${id}:rev`,
  searching: (id: string) => `plan:${id}:searching`,
};

function randomId(len = 7) {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

export class Plans {
  constructor(
    private store: Store,
    private now: () => Date = () => new Date(),
  ) {}

  private ttl(plan: Plan) {
    return planTtlSeconds(new Date(plan.mealAt), this.now());
  }

  private async bump(plan: Plan) {
    const ttl = this.ttl(plan);
    await this.store.incrby(K.rev(plan.id), 1, ttl);
  }

  private async savePlan(plan: Plan) {
    await this.store.set(K.plan(plan.id), plan, this.ttl(plan));
    await this.bump(plan);
  }

  async create(
    input: { meal: Meal; date: string; time: string; kind: Kind; cuisine: string; includeNonHalal: boolean },
    by: Session,
  ): Promise<Plan> {
    await enforce(this.store, "createPlan", by.deviceId, "You've made a lot of plans this hour. Try again later.", this.now().getTime());
    if ((await this.liveIds()).length >= MAX_PLANS) {
      throw new PlanError(`There are already ${MAX_PLANS} plans. Delete an old one first.`, 429);
    }
    const mealAt = mytToDate(input.date, input.time);
    if (mealAt.getTime() < this.now().getTime() - 30 * 60_000) throw new PlanError("That time has already passed.");
    if (mealAt.getTime() > this.now().getTime() + 60 * 24 * 3600_000) throw new PlanError("Plan at most 60 days ahead.");
    const plan: Plan = {
      id: randomId(),
      createdBy: by.deviceId,
      createdByName: by.name,
      createdAt: this.now().toISOString(),
      meal: input.meal,
      mealAt: mealAt.toISOString(),
      deadline: defaultDeadline(mealAt, this.now()).toISOString(),
      kind: input.kind,
      cuisine: input.cuisine,
      includeNonHalal: input.kind === "restaurant" && input.includeNonHalal,
      status: "open",
      lockedPlaceId: null,
      searchCount: 0,
      shortlist: [],
      searchedAt: null,
      searchNote: null,
    };
    await this.savePlan(plan);
    await this.store.sadd(K.index, plan.id);
    return plan;
  }

  /** Plan ids still in storage; drops expired ones from the index. */
  private async liveIds(): Promise<string[]> {
    const ids = await this.store.smembers(K.index);
    const live: string[] = [];
    for (const id of ids) {
      if (await this.store.get<Plan>(K.plan(id))) live.push(id);
      else await this.store.srem(K.index, id);
    }
    return live;
  }

  async rev(id: string): Promise<number> {
    return (await this.store.get<number>(K.rev(id))) ?? 0;
  }

  private async load(id: string): Promise<Plan> {
    const plan = await this.store.get<Plan>(K.plan(id));
    if (!plan) throw new PlanError("This plan doesn't exist or has expired.", 404);
    return plan;
  }

  private async people(id: string): Promise<Person[]> {
    const h = await this.store.hgetall<Person>(K.people(id));
    return Object.values(h).sort((a, b) => a.name.localeCompare(b.name));
  }

  private async votes(id: string): Promise<{ byPlace: Record<string, string[]>; names: Record<string, string> }> {
    const h = await this.store.hgetall<string>(K.votes(id));
    const byPlace: Record<string, string[]> = {};
    const names: Record<string, string> = {};
    for (const [field, name] of Object.entries(h)) {
      const [placeId, voter] = field.split("|");
      (byPlace[placeId] ??= []).push(voter);
      names[voter] = String(name);
    }
    return { byPlace, names };
  }

  /** Lock at the deadline if nobody did — evaluated lazily on read, no cron needed. */
  private async autoLock(plan: Plan): Promise<Plan> {
    if (plan.status !== "open" || this.now() < new Date(plan.deadline)) return plan;
    const { byPlace } = await this.votes(plan.id);
    plan.status = "locked";
    plan.lockedPlaceId = pickWinner(
      plan.shortlist.map((p) => p.placeId),
      byPlace,
    );
    await this.savePlan(plan);
    return plan;
  }

  async view(id: string, me: Session): Promise<PlanView & { rev: number; voterNames: Record<string, string> }> {
    const plan = await this.autoLock(await this.load(id));
    const [people, v, rev] = await Promise.all([this.people(id), this.votes(id), this.rev(id)]);
    return {
      ...plan,
      people,
      votes: v.byPlace,
      voterNames: v.names,
      rev,
      you: { deviceId: me.deviceId, name: me.name, isCreator: plan.createdBy === me.deviceId },
    };
  }

  /** Plans for today onwards (KL time). Earlier days are hidden from the list; their links still open. */
  async list() {
    const ids = await this.store.smembers(K.index);
    const startOfToday = mytToDate(todayMyt(this.now()), "00:00").getTime();
    const out = [];
    for (const id of ids) {
      const plan = await this.store.get<Plan>(K.plan(id));
      if (!plan) {
        await this.store.srem(K.index, id); // expired
        continue;
      }
      if (new Date(plan.mealAt).getTime() < startOfToday) continue;
      const [people, v] = await Promise.all([this.people(id), this.votes(id)]);
      const voters = new Set(Object.values(v.byPlace).flat());
      const locked = plan.lockedPlaceId ? plan.shortlist.find((s) => s.placeId === plan.lockedPlaceId) : null;
      out.push({
        id: plan.id,
        meal: plan.meal,
        mealAt: plan.mealAt,
        kind: plan.kind,
        cuisine: plan.cuisine,
        status: plan.status,
        createdByName: plan.createdByName,
        joined: people.length,
        voted: voters.size,
        lockedName: locked?.name ?? null,
      });
    }
    return out.sort((a, b) => a.mealAt.localeCompare(b.mealAt));
  }

  async addPerson(id: string, me: Session, input: { name?: string; loc: LatLng; label: string; self: boolean }) {
    const plan = await this.load(id);
    if (plan.status !== "open") throw new PlanError("This plan is locked.");
    if (!inServiceArea(input.loc)) throw new PlanError(OUTSIDE_SERVICE_AREA);
    if (!input.self && plan.createdBy !== me.deviceId) throw new PlanError("Only the plan creator can add others.", 403);
    const people = await this.people(id);
    const personId = input.self ? me.deviceId : `x${randomId(6)}`;
    const replacing = people.some((p) => p.id === personId);
    if (!replacing && people.length >= MAX_PEOPLE) throw new PlanError(`Max ${MAX_PEOPLE} people per plan.`);
    const name = input.self ? me.name : input.name;
    if (!name) throw new PlanError("Name is required.");
    const person: Person = {
      id: personId,
      name,
      loc: roundLocation(input.loc),
      label: input.label.slice(0, 60),
      addedBy: me.deviceId,
    };
    await this.store.hset(K.people(id), personId, person);
    await this.store.expire(K.people(id), this.ttl(plan));
    await this.bump(plan);
    return person;
  }

  async removePerson(id: string, me: Session, personId: string) {
    const plan = await this.load(id);
    if (plan.status !== "open") throw new PlanError("This plan is locked.");
    const people = await this.people(id);
    const p = people.find((x) => x.id === personId);
    if (!p) return;
    const allowed = p.id === me.deviceId || p.addedBy === me.deviceId || plan.createdBy === me.deviceId;
    if (!allowed) throw new PlanError("You can't remove this person.", 403);
    await this.store.hdel(K.people(id), personId);
    await this.bump(plan);
  }

  async vote(id: string, me: Session, placeId: string, on: boolean) {
    const plan = await this.autoLock(await this.load(id));
    if (plan.status !== "open") throw new PlanError("Voting is closed.");
    if (!plan.shortlist.some((p) => p.placeId === placeId)) throw new PlanError("That place isn't on the shortlist.");
    const field = `${placeId}|${me.deviceId}`;
    if (on) {
      await this.store.hset(K.votes(id), field, me.name);
      await this.store.expire(K.votes(id), this.ttl(plan));
    } else {
      await this.store.hdel(K.votes(id), field);
    }
    await this.bump(plan);
  }

  async search(id: string, me: Session, deps: Omit<SearchDeps, "store">) {
    let plan = await this.load(id);
    if (plan.status !== "open") throw new PlanError("This plan is locked.");
    if (plan.searchCount >= MAX_SEARCHES) throw new PlanError(`Max ${MAX_SEARCHES} searches per plan.`);
    const people = await this.people(id);
    if (people.length === 0) throw new PlanError("Add at least one person first.");
    await enforce(this.store, "search", me.deviceId, "You've run a lot of searches this hour. Try again later.", this.now().getTime());
    if (!(await this.store.setnx(K.searching(id), 1, 30))) throw new PlanError("Someone's already searching…", 409);
    try {
      const { shortlist, note } = await findPlaces(plan, people, { ...deps, store: this.store, now: this.now });
      const asked = plan;
      plan = await this.load(id); // re-read in case of concurrent edits
      if (!sameSettings(asked, plan)) throw new PlanError("The plan's settings changed while searching. Search again.", 409);
      plan.shortlist = shortlist;
      plan.searchNote = note;
      plan.searchedAt = this.now().toISOString();
      plan.searchCount += 1;
      // Drop votes for places that fell off the new shortlist.
      const keep = new Set(shortlist.map((s) => s.placeId));
      const votes = await this.store.hgetall<string>(K.votes(id));
      for (const field of Object.keys(votes)) {
        if (!keep.has(field.split("|")[0])) await this.store.hdel(K.votes(id), field);
      }
      await this.savePlan(plan);
      return plan;
    } finally {
      await this.store.del(K.searching(id));
    }
  }

  /** Is this photo on the plan's shortlist? Only those may be fetched (and billed). */
  async hasPhoto(id: string, name: string): Promise<boolean> {
    const plan = await this.load(id);
    return plan.shortlist.some((p) => p.photo?.name === name);
  }

  async lock(id: string, me: Session) {
    const plan = await this.load(id);
    if (plan.createdBy !== me.deviceId) throw new PlanError("Only the plan creator can lock it in.", 403);
    if (plan.status === "locked") return plan;
    if (plan.shortlist.length === 0) throw new PlanError("Find places first.");
    const { byPlace } = await this.votes(id);
    plan.status = "locked";
    plan.lockedPlaceId = pickWinner(
      plan.shortlist.map((p) => p.placeId),
      byPlace,
    );
    await this.savePlan(plan);
    return plan;
  }

  /** Change Where / Craving. Results for the old settings no longer apply, so the shortlist and votes go. */
  async editPlan(id: string, me: Session, input: PlanSettings) {
    const plan = await this.load(id);
    if (plan.createdBy !== me.deviceId) throw new PlanError("Only the plan creator can change the plan.", 403);
    if (plan.status !== "open") throw new PlanError("This plan is locked. Unlock it first.");
    if (!CUISINES.some((c) => c.key === input.cuisine)) throw new PlanError("Pick a craving from the list.");
    const next: PlanSettings = {
      kind: input.kind,
      cuisine: input.cuisine,
      includeNonHalal: input.kind === "restaurant" && input.includeNonHalal,
    };
    if (sameSettings(plan, next)) return plan;
    if (plan.shortlist.length && plan.searchCount >= MAX_SEARCHES) {
      throw new PlanError("No searches left, so changing this would leave the plan with no places.");
    }
    Object.assign(plan, next, { shortlist: [], searchNote: null, searchedAt: null });
    await this.store.del(K.votes(id));
    await this.savePlan(plan);
    return plan;
  }

  /** Reopen a locked plan so people can be changed and searched again. Shortlist and votes stay. */
  async unlock(id: string, me: Session) {
    const plan = await this.load(id);
    if (plan.createdBy !== me.deviceId) throw new PlanError("Only the plan creator can unlock it.", 403);
    if (plan.status === "open") return plan;
    if (this.now() >= new Date(plan.deadline)) throw new PlanError("It's past the voting deadline, so this plan can't be unlocked.");
    plan.status = "open";
    plan.lockedPlaceId = null;
    await this.savePlan(plan);
    return plan;
  }

  async remove(id: string, me: Session) {
    const plan = await this.load(id);
    if (plan.createdBy !== me.deviceId) throw new PlanError("Only the plan creator can delete it.", 403);
    await this.store.del(K.plan(id), K.people(id), K.votes(id), K.rev(id));
    await this.store.srem(K.index, id);
  }
}
