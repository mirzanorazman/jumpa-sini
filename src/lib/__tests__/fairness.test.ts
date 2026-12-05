import { describe, expect, it } from "vitest";
import { pickWinner, preRank, rankByFairness } from "../fairness";
import { roundLocation } from "../geo";

const ids = ["ali", "siti", "you"];

describe("rankByFairness", () => {
  it("prefers the lowest worst-case trip, even if the total is higher", () => {
    const close_for_two = { id: "A", rating: 4.5, travel: { ali: 300, siti: 300, you: 3000 } }; // worst 50m
    const balanced = { id: "B", rating: 4.0, travel: { ali: 1500, siti: 1500, you: 1500 } }; // worst 25m
    expect(rankByFairness([close_for_two, balanced], ids).map((p) => p.id)).toEqual(["B", "A"]);
  });

  it("breaks worst-case ties by total, then by rating", () => {
    const a = { id: "A", rating: 4.0, travel: { ali: 1200, siti: 1200, you: 1200 } };
    const b = { id: "B", rating: 4.0, travel: { ali: 1200, siti: 600, you: 600 } };
    const c = { id: "C", rating: 4.8, travel: { ali: 1200, siti: 600, you: 600 } };
    expect(rankByFairness([a, b, c], ids).map((p) => p.id)).toEqual(["C", "B", "A"]);
  });

  it("ranks places with a missing route last", () => {
    const noRoute = { id: "X", rating: 5, travel: { ali: 100, siti: null, you: 100 } };
    const ok = { id: "Y", rating: 3, travel: { ali: 2000, siti: 2000, you: 2000 } };
    expect(rankByFairness([noRoute, ok], ids).map((p) => p.id)).toEqual(["Y", "X"]);
  });
});

describe("pickWinner", () => {
  it("picks the most-voted place", () => {
    expect(pickWinner(["A", "B", "C"], { B: ["ali", "siti"], A: ["you"] })).toBe("B");
  });
  it("breaks ties by fairness order", () => {
    expect(pickWinner(["A", "B"], { A: ["ali"], B: ["siti"] })).toBe("A");
  });
  it("falls back to the fairest place with no votes", () => {
    expect(pickWinner(["A", "B"], {})).toBe("A");
  });
});

describe("preRank", () => {
  it("keeps the best-reviewed nearby places", () => {
    const mid = { lat: 3.1, lng: 101.6 };
    const cands = [
      { placeId: "far-great", loc: { lat: 3.19, lng: 101.6 }, rating: 4.8, reviews: 5000 },
      { placeId: "near-good", loc: { lat: 3.101, lng: 101.6 }, rating: 4.4, reviews: 800 },
      { placeId: "near-meh", loc: { lat: 3.102, lng: 101.6 }, rating: 3.2, reviews: 25 },
    ];
    expect(preRank(cands, mid, 2).map((c) => c.placeId)).toEqual(["near-good", "far-great"]);
  });
});

describe("roundLocation", () => {
  it("snaps to a ~500 m grid", () => {
    expect(roundLocation({ lat: 3.13912, lng: 101.68653 })).toEqual({ lat: 3.14, lng: 101.685 });
  });
  it("is stable for points already on the grid", () => {
    expect(roundLocation({ lat: 3.145, lng: 101.7 })).toEqual({ lat: 3.145, lng: 101.7 });
  });
});
