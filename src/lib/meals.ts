import type { Meal } from "./types";

export const MYT_OFFSET_MIN = 8 * 60; // Asia/Kuala_Lumpur, no DST

export type MealIconKey = "sunrise" | "sun" | "moon" | "supper";

export const MEALS: { key: Meal; label: string; icon: MealIconKey; defaultTime: string }[] = [
  { key: "breakfast", label: "Breakfast", icon: "sunrise", defaultTime: "08:30" },
  { key: "lunch", label: "Lunch", icon: "sun", defaultTime: "12:30" },
  { key: "dinner", label: "Dinner", icon: "moon", defaultTime: "19:30" },
  { key: "supper", label: "Supper", icon: "supper", defaultTime: "22:30" },
];

export const CUISINES: { key: string; label: string; term: string }[] = [
  { key: "any", label: "Any", term: "" },
  { key: "malay", label: "Malay", term: "malay" },
  { key: "chinese", label: "Chinese", term: "chinese" },
  { key: "mamak", label: "Mamak / Indian", term: "mamak indian" },
  { key: "japanese", label: "Japanese", term: "japanese" },
  { key: "korean", label: "Korean", term: "korean" },
  { key: "thai", label: "Thai", term: "thai" },
  { key: "western", label: "Western", term: "western" },
  { key: "middle-eastern", label: "Middle Eastern", term: "middle eastern arab" },
  { key: "indonesian", label: "Indonesian", term: "indonesian" },
  { key: "vegetarian", label: "Vegetarian", term: "vegetarian" },
  { key: "desserts", label: "Desserts", term: "dessert" },
];

export function mealLabel(meal: Meal) {
  return MEALS.find((m) => m.key === meal)?.label ?? meal;
}

export function cuisineLabel(key: string) {
  return CUISINES.find((c) => c.key === key)?.label ?? key;
}

/** "2026-12-05" + "19:30" in KL time → Date (UTC instant). */
export function mytToDate(date: string, time: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return new Date(Date.UTC(y, mo - 1, d, h, mi) - MYT_OFFSET_MIN * 60_000);
}

/** Shift an instant so its UTC fields read as KL wall-clock time. */
function asMyt(d: Date) {
  return new Date(d.getTime() + MYT_OFFSET_MIN * 60_000);
}

/** Today's date in KL as "YYYY-MM-DD". */
export function todayMyt(now = new Date()): string {
  return asMyt(now).toISOString().slice(0, 10);
}

/** Minute of the week in KL time, Sunday 00:00 = 0 (matches Places `day` numbering). */
export function mytMinuteOfWeek(d: Date): number {
  const m = asMyt(d);
  return m.getUTCDay() * 1440 + m.getUTCHours() * 60 + m.getUTCMinutes();
}

/** e.g. "Fri 5 Dec, 7:30 pm" */
export function formatMealTime(iso: string): string {
  const m = asMyt(new Date(iso));
  const day = m.toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return `${day}, ${formatClock(m.getUTCHours(), m.getUTCMinutes())}`;
}

export function formatClock(h: number, mi: number): string {
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(mi).padStart(2, "0")} ${suffix}`;
}

export function formatMealClock(iso: string): string {
  const m = asMyt(new Date(iso));
  return formatClock(m.getUTCHours(), m.getUTCMinutes());
}

/** Default voting deadline: 1 h before the meal, but never earlier than 15 min from now. */
export function defaultDeadline(mealAt: Date, now = new Date()): Date {
  const oneHourBefore = mealAt.getTime() - 60 * 60_000;
  return new Date(Math.max(oneHourBefore, Math.min(now.getTime() + 15 * 60_000, mealAt.getTime())));
}

/** Plans expire 2 days after the meal. Returns TTL in seconds (min 1 h). */
export function planTtlSeconds(mealAt: Date, now = new Date()): number {
  const expires = mealAt.getTime() + 2 * 24 * 3600_000;
  return Math.max(3600, Math.ceil((expires - now.getTime()) / 1000));
}

/** Next upcoming meal (≥45 min away) in KL time; else tomorrow's lunch. Runs on the server per request. */
export function planDefaults(now: Date) {
  const today = todayMyt(now);
  const next = MEALS.find((m) => mytToDate(today, m.defaultTime).getTime() > now.getTime() + 45 * 60_000);
  return next
    ? { today, meal: next.key, time: next.defaultTime, date: today }
    : { today, meal: "lunch" as Meal, time: "12:30", date: addDays(today, 1) };
}

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

