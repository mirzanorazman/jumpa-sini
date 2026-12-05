import { describe, expect, it } from "vitest";
import { looksNonHalal } from "../halal";

describe("looksNonHalal", () => {
  it.each([
    "Restoran Bak Kut Teh Klang",
    "Sun Fatt Char Siu",
    "Ah Ma Siew Yoke",
    "Roast Pork King",
    "Babi Panggang Corner",
    "The Beer Factory",
    "Taps Beer Bar",
    "Non-Halal Kitchen",
  ])("blocks %s", (name) => {
    expect(looksNonHalal({ name, types: ["restaurant"] })).toBe(true);
  });

  it.each(["Pork-Free Dim Sum House", "No Pork Chinese Kitchen", "Nasi Kandar Pelita", "Village Park Restaurant"])(
    "keeps %s",
    (name) => {
      expect(looksNonHalal({ name, types: ["restaurant"] })).toBe(false);
    },
  );

  it("blocks bars and pubs by Google type", () => {
    expect(looksNonHalal({ name: "The Social", types: ["restaurant", "bar"] })).toBe(true);
    expect(looksNonHalal({ name: "Something", primaryType: "pub" })).toBe(true);
  });

  it("does not block on substrings like 'porkchop' lookalikes in other words", () => {
    expect(looksNonHalal({ name: "Kopi Barbershop Cafe", types: ["cafe"] })).toBe(false);
  });
});
