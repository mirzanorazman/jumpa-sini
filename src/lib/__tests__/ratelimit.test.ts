import { describe, expect, it } from "vitest";
import { LIMITS, RateLimitError, atLimit, enforce, hit } from "../ratelimit";
import { safeNext } from "../safe-next";
import { MemoryStore } from "../store";

describe("rate limits", () => {
  it("allows up to the max per window, then refuses, then resets next window", async () => {
    let now = 1_000_000_000_000;
    const store = new MemoryStore(() => now);
    const { max, windowS } = LIMITS.search;
    for (let i = 0; i < max; i++) expect(await hit(store, "search", "dev-a", now)).toBe(true);
    expect(await hit(store, "search", "dev-a", now)).toBe(false);
    expect(await hit(store, "search", "dev-b", now)).toBe(true); // per subject
    now += windowS * 1000;
    expect(await hit(store, "search", "dev-a", now)).toBe(true);
  });

  it("atLimit peeks without counting", async () => {
    const now = 1_000_000_000_000;
    const store = new MemoryStore(() => now);
    for (let i = 0; i < LIMITS.loginFailures.max - 1; i++) await hit(store, "loginFailures", "all", now);
    expect(await atLimit(store, "loginFailures", "all", now)).toBe(false);
    expect(await atLimit(store, "loginFailures", "all", now)).toBe(false);
    await hit(store, "loginFailures", "all", now);
    expect(await atLimit(store, "loginFailures", "all", now)).toBe(true);
  });

  it("enforce throws RateLimitError past the max", async () => {
    const now = 1_000_000_000_000;
    const store = new MemoryStore(() => now);
    for (let i = 0; i < LIMITS.createPlan.max; i++) await enforce(store, "createPlan", "d", "slow down", now);
    await expect(enforce(store, "createPlan", "d", "slow down", now)).rejects.toBeInstanceOf(RateLimitError);
  });
});

describe("safeNext", () => {
  const origin = "https://jumpa.vercel.app";
  it("keeps same-site paths", () => {
    expect(safeNext("/p/abc123", origin)).toBe("/p/abc123");
    expect(safeNext("/new?x=1#y", origin)).toBe("/new?x=1#y");
    expect(safeNext(null, origin)).toBe("/");
  });
  it("refuses other sites, including the backslash and tab tricks", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\t/evil.com", "https://evil.com", "javascript:alert(1)"]) {
      expect(safeNext(bad, origin)).toBe("/");
    }
  });
});
