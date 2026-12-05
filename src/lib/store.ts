import { Redis } from "@upstash/redis";

/**
 * Tiny KV surface we need. Upstash Redis in production; in-memory for local dev
 * (and tests) when no Redis env vars are set.
 */
export interface Store {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  /** Set only if absent. Returns true if it was set (i.e. you got the lock). */
  setnx(key: string, value: unknown, ttlSeconds: number): Promise<boolean>;
  del(...keys: string[]): Promise<void>;
  incrby(key: string, by: number, ttlSeconds?: number): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<void>;
  hset(key: string, field: string, value: unknown): Promise<void>;
  hdel(key: string, field: string): Promise<void>;
  hgetall<T>(key: string): Promise<Record<string, T>>;
  sadd(key: string, member: string): Promise<void>;
  srem(key: string, member: string): Promise<void>;
  smembers(key: string): Promise<string[]>;
}

class RedisStore implements Store {
  constructor(private r: Redis) {}
  async get<T>(key: string) {
    return (await this.r.get<T>(key)) ?? null;
  }
  async set(key: string, value: unknown, ttl?: number) {
    if (ttl) await this.r.set(key, value, { ex: ttl });
    else await this.r.set(key, value);
  }
  async setnx(key: string, value: unknown, ttl: number) {
    return (await this.r.set(key, value, { nx: true, ex: ttl })) === "OK";
  }
  async del(...keys: string[]) {
    if (keys.length) await this.r.del(...keys);
  }
  async incrby(key: string, by: number, ttl?: number) {
    const v = await this.r.incrby(key, by);
    if (ttl && v === by) await this.r.expire(key, ttl);
    return v;
  }
  async expire(key: string, ttl: number) {
    await this.r.expire(key, ttl);
  }
  async hset(key: string, field: string, value: unknown) {
    await this.r.hset(key, { [field]: value });
  }
  async hdel(key: string, field: string) {
    await this.r.hdel(key, field);
  }
  async hgetall<T>(key: string) {
    return ((await this.r.hgetall<Record<string, T>>(key)) ?? {}) as Record<string, T>;
  }
  async sadd(key: string, member: string) {
    await this.r.sadd(key, member);
  }
  async srem(key: string, member: string) {
    await this.r.srem(key, member);
  }
  async smembers(key: string) {
    return (await this.r.smembers(key)) as string[];
  }
}

type Entry = { v: unknown; exp: number | null };

export class MemoryStore implements Store {
  private m = new Map<string, Entry>();
  constructor(private now: () => number = Date.now) {}

  private live(key: string): Entry | undefined {
    const e = this.m.get(key);
    if (e && e.exp !== null && e.exp <= this.now()) {
      this.m.delete(key);
      return undefined;
    }
    return e;
  }
  private put(key: string, v: unknown, ttl?: number) {
    const prev = this.live(key);
    this.m.set(key, { v, exp: ttl ? this.now() + ttl * 1000 : (prev?.exp ?? null) });
  }
  async get<T>(key: string) {
    const e = this.live(key);
    return e ? (structuredClone(e.v) as T) : null;
  }
  async set(key: string, value: unknown, ttl?: number) {
    this.m.set(key, { v: structuredClone(value), exp: ttl ? this.now() + ttl * 1000 : null });
  }
  async setnx(key: string, value: unknown, ttl: number) {
    if (this.live(key)) return false;
    await this.set(key, value, ttl);
    return true;
  }
  async del(...keys: string[]) {
    keys.forEach((k) => this.m.delete(k));
  }
  async incrby(key: string, by: number, ttl?: number) {
    const cur = (this.live(key)?.v as number) ?? 0;
    const isNew = !this.live(key);
    this.put(key, cur + by, isNew ? ttl : undefined);
    return cur + by;
  }
  async expire(key: string, ttl: number) {
    const e = this.live(key);
    if (e) e.exp = this.now() + ttl * 1000;
  }
  async hset(key: string, field: string, value: unknown) {
    const h = ((this.live(key)?.v as Record<string, unknown>) ?? {}) as Record<string, unknown>;
    h[field] = structuredClone(value);
    this.put(key, h);
  }
  async hdel(key: string, field: string) {
    const h = this.live(key)?.v as Record<string, unknown> | undefined;
    if (h) delete h[field];
  }
  async hgetall<T>(key: string) {
    return structuredClone((this.live(key)?.v as Record<string, T>) ?? {});
  }
  async sadd(key: string, member: string) {
    const s = new Set((this.live(key)?.v as string[]) ?? []);
    s.add(member);
    this.put(key, [...s]);
  }
  async srem(key: string, member: string) {
    const arr = (this.live(key)?.v as string[]) ?? [];
    this.put(key, arr.filter((x) => x !== member));
  }
  async smembers(key: string) {
    return [...((this.live(key)?.v as string[]) ?? [])];
  }
}

let singleton: Store | null = null;

export function getStore(): Store {
  if (singleton) return singleton;
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    singleton = new RedisStore(new Redis({ url, token }));
  } else {
    if (process.env.VERCEL) throw new Error("Redis is not configured. Connect Upstash in Vercel → Storage.");
    // Survive dev hot reloads.
    const g = globalThis as unknown as { __jsMemStore?: Store };
    singleton = g.__jsMemStore ??= new MemoryStore();
  }
  return singleton;
}
