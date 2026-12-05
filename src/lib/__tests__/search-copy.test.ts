import { describe, expect, it } from "vitest";
import { searchCopy } from "../search-copy";

const base = { kind: "restaurant" as const, mealAt: "2026-12-05T11:30:00.000Z", midLabel: "Subang Jaya" };

describe("searchCopy", () => {
  it("builds the headline and three steps", () => {
    expect(searchCopy({ ...base, people: 3 })).toEqual({
      headline: "Finding the fairest spot for 3 of you",
      steps: [
        "Middle point: near Subang Jaya",
        "Searching nearby restaurants open at 7:30 pm",
        "Checking Saturday traffic for up to 30 drives…",
      ],
    });
  });
  it("says cafes for cafe plans", () => {
    expect(searchCopy({ ...base, kind: "cafe", people: 2 }).steps[1]).toBe("Searching nearby cafes open at 7:30 pm");
  });
  it("reads naturally for one person", () => {
    const c = searchCopy({ ...base, people: 1 });
    expect(c.headline).toBe("Finding the best spot for you");
    expect(c.steps[2]).toBe("Checking Saturday traffic for up to 10 drives…");
  });
  it("uses the Malaysian weekday, not the UTC one", () => {
    // 2026-12-05T17:00Z is Sunday 1 am in KL.
    expect(searchCopy({ ...base, mealAt: "2026-12-05T17:00:00.000Z", people: 2 }).steps[2]).toBe(
      "Checking Sunday traffic for up to 20 drives…",
    );
  });
});
