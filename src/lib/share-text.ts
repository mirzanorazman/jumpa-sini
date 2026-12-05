import { MEALS, cuisineLabel, formatMealTime } from "./meals";
import type { PlanView, ShortlistPlace } from "./types";

// WhatsApp share text. Copy is unchanged from v1 (emoji here are for the chat, not the UI).

type PlanBits = Pick<PlanView, "meal" | "mealAt" | "kind" | "cuisine">;

function heading(plan: PlanBits) {
  const meal = MEALS.find((m) => m.key === plan.meal)!;
  return `${meal.label} · ${formatMealTime(plan.mealAt)}`;
}

export function inviteText(plan: PlanBits, planUrl: string): string {
  return [
    `📍 Where should we eat?`,
    `*${heading(plan)}*`,
    `${plan.kind === "cafe" ? "Cafe" : "Restaurant"}${plan.cuisine !== "any" ? ` · ${cuisineLabel(plan.cuisine)}` : ""}`,
    ``,
    `Add where you're coming from and vote:`,
    planUrl,
  ].join("\n");
}

export function winnerText(plan: PlanBits, winner: ShortlistPlace, planUrl: string): string {
  return [
    `✅ *${heading(plan)}*`,
    `🍽️ *${winner.name}*${winner.rating != null ? ` ★${winner.rating.toFixed(1)} (${winner.reviews.toLocaleString()})` : ""}`,
    winner.area ? `📍 ${winner.area}` : "",
    winner.mapsUrl,
    ``,
    `Plan: ${planUrl}`,
  ]
    .filter((l, i, a) => l !== "" || a[i - 1] !== "")
    .join("\n");
}
