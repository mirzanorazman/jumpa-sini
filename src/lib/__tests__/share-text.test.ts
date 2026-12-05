import { describe, expect, it } from "vitest";
import { inviteText, winnerText } from "../share-text";
import type { PlanView, ShortlistPlace } from "../types";

const plan = {
  meal: "dinner",
  mealAt: "2026-12-05T11:30:00.000Z",
  kind: "restaurant",
  cuisine: "malay",
} as PlanView;

const winner = {
  name: "Warung Selera Kampung",
  rating: 4.5,
  reviews: 1204,
  area: "SS2, PJ",
  mapsUrl: "https://maps.google.com/?cid=1",
} as ShortlistPlace;

describe("share text (unchanged from v1)", () => {
  it("invite", () => {
    expect(inviteText(plan, "https://x/p/abc")).toBe(
      "📍 Where should we eat?\n*Dinner · Sat, 5 Dec, 7:30 pm*\nRestaurant · Malay\n\nAdd where you're coming from and vote:\nhttps://x/p/abc",
    );
  });
  it("winner", () => {
    expect(winnerText(plan, winner, "https://x/p/abc")).toBe(
      "✅ *Dinner · Sat, 5 Dec, 7:30 pm*\n🍽️ *Warung Selera Kampung* ★4.5 (1,204)\n📍 SS2, PJ\nhttps://maps.google.com/?cid=1\n\nPlan: https://x/p/abc",
    );
  });
  it("winner without rating or area keeps v1 output (blank line where the area was)", () => {
    const bare = { ...winner, rating: null, area: "" } as ShortlistPlace;
    expect(winnerText(plan, bare, "u")).toBe("✅ *Dinner · Sat, 5 Dec, 7:30 pm*\n🍽️ *Warung Selera Kampung*\n\nhttps://maps.google.com/?cid=1\n\nPlan: u");
  });
});
