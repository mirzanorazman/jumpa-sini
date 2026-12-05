import { MYT_OFFSET_MIN, formatMealClock } from "./meals";
import type { Kind } from "./types";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Copy for the searching card (spec §5.4 state 5). Up to 10 places × n people drives. */
export function searchCopy({
  people,
  kind,
  mealAt,
  midLabel,
}: {
  people: number;
  kind: Kind;
  mealAt: string;
  midLabel: string;
}): { headline: string; steps: [string, string, string] } {
  const weekday = WEEKDAYS[new Date(Date.parse(mealAt) + MYT_OFFSET_MIN * 60_000).getUTCDay()];
  return {
    headline: people === 1 ? "Finding the best spot for you" : `Finding the fairest spot for ${people} of you`,
    steps: [
      `Middle point: near ${midLabel}`,
      `Searching nearby ${kind === "cafe" ? "cafes" : "restaurants"} open at ${formatMealClock(mealAt)}`,
      `Checking ${weekday} traffic for up to ${people * 10} drives…`,
    ],
  };
}
