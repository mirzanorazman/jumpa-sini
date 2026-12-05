import type { Store } from "./store";

/**
 * Fixed-window counters in the store. Subjects are an IP, a device id, or "all".
 * These stop one passcode holder from spending the whole group's Google budget,
 * and stop passcode guessing spread across many IPs.
 */
export const LIMITS = {
  loginPerIp: { max: 5, windowS: 60 },
  /** Wrong passcodes from everyone combined. Past this, login pauses for the rest of the hour. */
  loginFailures: { max: 100, windowS: 3600 },
  createPlan: { max: 5, windowS: 3600 },
  search: { max: 10, windowS: 3600 },
  /** Photo lookups that miss the cache (each one costs a Google call). */
  photo: { max: 40, windowS: 3600 },
} as const;

export type LimitName = keyof typeof LIMITS;

export class RateLimitError extends Error {}

function key(name: LimitName, subject: string, now: number) {
  return `ratelimit:${name}:${subject}:${Math.floor(now / 1000 / LIMITS[name].windowS)}`;
}

/** Count one hit. True while still within the limit. */
export async function hit(store: Store, name: LimitName, subject: string, now = Date.now()): Promise<boolean> {
  const n = await store.incrby(key(name, subject, now), 1, LIMITS[name].windowS * 2);
  return n <= LIMITS[name].max;
}

/** Already at the limit? Does not count a hit. */
export async function atLimit(store: Store, name: LimitName, subject: string, now = Date.now()): Promise<boolean> {
  return ((await store.get<number>(key(name, subject, now))) ?? 0) >= LIMITS[name].max;
}

/** Count one hit, or throw RateLimitError (mapped to 429) with this message. */
export async function enforce(store: Store, name: LimitName, subject: string, message: string, now = Date.now()) {
  if (!(await hit(store, name, subject, now))) throw new RateLimitError(message);
}
