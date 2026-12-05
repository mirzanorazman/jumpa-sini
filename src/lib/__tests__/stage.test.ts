import { describe, expect, it } from "vitest";
import { PERSON_COLORS, candidateDots, driveRows, elbowPath, fitProjector, initials, maxTravel, personColor, remainingDelay, resolveSelected, seededRandom, streetPath } from "../stage";
import type { Person, ShortlistPlace } from "../types";

const box = { width: 390, height: 844, padTop: 100, padBottom: 400, padX: 40 };
const person = (id: string, name: string): Person => ({ id, name, loc: { lat: 3.1, lng: 101.6 }, label: "", addedBy: id });
const place = (travel: Record<string, number | null>, estimated = false) => ({ placeId: "p", travel, estimated }) as unknown as ShortlistPlace;
const nums = (d: string) => d.match(/-?\d+(\.\d+)?/g)!.map(Number);

describe("personColor", () => {
  it("gives 10 distinct colours then wraps", () => {
    expect(new Set(PERSON_COLORS).size).toBe(10);
    expect(personColor(0)).toBe("#2563EB");
    expect(personColor(10)).toBe(personColor(0));
  });
});

describe("initials", () => {
  it("handles one word, two words, empty and emoji names", () => {
    expect(initials("Siti")).toBe("SI");
    expect(initials("Wei Jie")).toBe("WJ");
    expect(initials("a")).toBe("A");
    expect(initials("  ")).toBe("?");
    const e = initials("😀 Ali");
    expect(e).toBe("😀A");
    expect(e).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });
});

describe("fitProjector", () => {
  it("keeps all points inside the padded box", () => {
    const pts = [{ lat: 3.07, lng: 101.52 }, { lat: 3.2, lng: 101.72 }, { lat: 3.09, lng: 101.74 }];
    const proj = fitProjector(pts, box);
    for (const p of pts.map(proj)) {
      expect(p.x).toBeGreaterThanOrEqual(40); expect(p.x).toBeLessThanOrEqual(350);
      expect(p.y).toBeGreaterThanOrEqual(100); expect(p.y).toBeLessThanOrEqual(444);
    }
  });
  it("puts a single point, identical points or no points at the centre without NaN", () => {
    const centre = { x: 195, y: 272 };
    expect(fitProjector([], box)({ lat: 3, lng: 101 })).toEqual(centre);
    expect(fitProjector([{ lat: 3, lng: 101 }], box)({ lat: 3, lng: 101 })).toEqual(centre);
    const same = fitProjector([{ lat: 3, lng: 101 }, { lat: 3, lng: 101 }], box);
    expect(same({ lat: 3, lng: 101 })).toEqual(centre);
  });
});

describe("paths", () => {
  it("streetPath is deterministic, axis-aligned, and ends at the target", () => {
    const a = streetPath({ x: 10, y: 20 }, { x: 200, y: 300 }, "siti");
    expect(a).toBe(streetPath({ x: 10, y: 20 }, { x: 200, y: 300 }, "siti"));
    const n = nums(a);
    expect(n.slice(0, 2)).toEqual([10, 20]);
    expect(n.slice(-2)).toEqual([200, 300]);
    const segs = n.length / 2 - 1;
    expect(segs).toBeGreaterThanOrEqual(3); expect(segs).toBeLessThanOrEqual(5);
    for (let i = 2; i < n.length; i += 2) expect(n[i] === n[i - 2] || n[i + 1] === n[i - 1]).toBe(true);
  });
  it("streetPath with from === to has no NaN", () => {
    expect(streetPath({ x: 5, y: 5 }, { x: 5, y: 5 }, "x")).not.toMatch(/NaN/);
  });
  it("elbowPath can start a gap along the path, so lines begin at an avatar's edge", () => {
    expect(elbowPath({ x: 0, y: 0 }, { x: 100, y: 100 }, 22)).toBe("M0 22 L0 50 L100 50 L100 100");
    // First leg shorter than the gap: the start moves onto the horizontal leg.
    expect(elbowPath({ x: 0, y: 0 }, { x: 100, y: 20 }, 22)).toBe("M12 10 L100 10 L100 20");
    // An end gap stops short of the destination (the place pin's head).
    expect(elbowPath({ x: 0, y: 0 }, { x: 100, y: 100 }, 22, 18)).toBe("M0 22 L0 50 L100 50 L100 82");
    expect(elbowPath({ x: 0, y: 0 }, { x: 100, y: 100 }, 0, 60)).toBe("M0 0 L0 50 L90 50");
    // Whole path shorter than the gap: nothing to draw.
    expect(elbowPath({ x: 0, y: 0 }, { x: 4, y: 4 }, 22)).toBe("");
  });
  it("elbowPath goes via the vertical midpoint", () => {
    expect(elbowPath({ x: 0, y: 0 }, { x: 100, y: 51 })).toBe("M0 0 L0 26 L100 26 L100 51");
  });
  it("candidateDots stay within the radius and are seeded", () => {
    const d = candidateDots({ x: 100, y: 100 }, 60, 8, "plan1");
    expect(d).toHaveLength(8);
    for (const p of d) expect(Math.hypot(p.x - 100, p.y - 100)).toBeLessThanOrEqual(60);
    expect(d).toEqual(candidateDots({ x: 100, y: 100 }, 60, 8, "plan1"));
    expect(seededRandom("a")()).not.toBe(seededRandom("b")());
  });
});

describe("driveRows", () => {
  const people = [person("me", "Aiman"), person("s", "Siti"), person("w", "Wei Jie")];
  it("labels you, marks the longest, scales bars", () => {
    const rows = driveRows(place({ me: 600, s: 1200, w: 900 }), people, "me", 1200);
    expect(rows.map((r) => r.label)).toEqual(["You", "Siti", "Wei Jie"]);
    expect(rows.map((r) => r.longest)).toEqual([false, true, false]);
    expect(rows.map((r) => r.pct)).toEqual([50, 100, 75]);
    expect(rows[0].text).toBe("10m");
  });
  it("shows a dash and empty bar for missing times and ignores them for longest", () => {
    const rows = driveRows(place({ me: 600, s: null }), people, "me", 1200);
    expect(rows[1]).toMatchObject({ seconds: null, text: "–", pct: 0, longest: false });
    expect(rows[2]).toMatchObject({ seconds: null, text: "–", pct: 0 });
    expect(rows[0].longest).toBe(true);
  });
  it("prefixes estimates with ~ and never marks longest for one person", () => {
    expect(driveRows(place({ me: 600 }, true), [people[0]], "me", 600)[0]).toMatchObject({ text: "~10m", longest: false });
  });
});

describe("maxTravel / resolveSelected / remainingDelay", () => {
  it("maxTravel ignores nulls and is at least 1", () => {
    expect(maxTravel([place({ a: 100, b: null }), place({ a: 300 })])).toBe(300);
    expect(maxTravel([])).toBe(1);
  });
  it("falls back to the first place when the selection disappears", () => {
    const list = [{ placeId: "A" }, { placeId: "B" }] as ShortlistPlace[];
    expect(resolveSelected(list, "B")).toBe("B");
    expect(resolveSelected(list, "Z")).toBe("A");
    expect(resolveSelected(list, null)).toBe("A");
    expect(resolveSelected([], "A")).toBeNull();
  });
  it("keeps the search animation up for at least 1.6 s", () => {
    expect(remainingDelay(1000, 1500)).toBe(1100);
    expect(remainingDelay(1000, 4000)).toBe(0);
  });
});
