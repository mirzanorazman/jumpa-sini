import { mins } from "./client";
import { MYT_OFFSET_MIN, formatMealClock } from "./meals";
import type { Kind, Person, ShortlistPlace } from "./types";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Weekday of an instant in Malaysia, e.g. "Saturday". */
export function mytWeekday(iso: string): string {
  return WEEKDAYS[new Date(Date.parse(iso) + MYT_OFFSET_MIN * 60_000).getUTCDay()];
}

/** Locked card line (spec §5.4 state 7). Null when nobody has a drive time. */
export function fairnessLine(place: ShortlistPlace, people: Person[], mealAt: string): string | null {
  const known = people.map((p) => place.travel[p.id]).filter((s): s is number => s != null);
  if (!known.length) return null;
  const worst = mins(Math.max(...known));
  return place.estimated
    ? `Nobody drives more than about ${worst}, estimated`
    : `Nobody drives more than ${worst} in ${mytWeekday(mealAt)} traffic`;
}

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
  const weekday = mytWeekday(mealAt);
  return {
    headline: people === 1 ? "Finding the best spot for you" : `Finding the fairest spot for ${people} of you`,
    steps: [
      `Middle point: near ${midLabel}`,
      `Searching nearby ${kind === "cafe" ? "cafes" : "restaurants"} open at ${formatMealClock(mealAt)}`,
      `Checking ${weekday} traffic for up to ${people * 10} drives…`,
    ],
  };
}
