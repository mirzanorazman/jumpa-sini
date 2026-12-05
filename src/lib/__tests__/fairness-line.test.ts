import { describe, expect, it } from "vitest";
import { fairnessLine } from "../search-copy";
import type { Person, ShortlistPlace } from "../types";

const people = [{ id: "a" }, { id: "b" }] as Person[];
const place = (travel: Record<string, number | null>, estimated = false) => ({ travel, estimated }) as ShortlistPlace;
const sat = "2026-12-05T11:30:00.000Z";

describe("fairnessLine", () => {
  it("names the worst drive and the meal's weekday", () => {
    expect(fairnessLine(place({ a: 1500, b: 2100 }), people, sat)).toBe("Nobody drives more than 35m in Saturday traffic");
  });
  it("hedges estimated times", () => {
    expect(fairnessLine(place({ a: 1500, b: 2100 }, true), people, sat)).toBe("Nobody drives more than about 35m, estimated");
  });
  it("ignores people with no route and returns null when nobody has one", () => {
    expect(fairnessLine(place({ a: null, b: 600 }), people, sat)).toBe("Nobody drives more than 10m in Saturday traffic");
    expect(fairnessLine(place({ a: null }), people, sat)).toBeNull();
  });
});
