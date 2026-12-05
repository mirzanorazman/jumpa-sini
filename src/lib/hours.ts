import { mytMinuteOfWeek } from "./meals";
import type { OpeningPeriod } from "./types";

const WEEK = 7 * 1440;

/**
 * Is a place open at `when` (KL time), given Places API `regularOpeningHours.periods`?
 * Returns null when hours aren't listed.
 *
 * Handles: periods crossing midnight (Fri 18:00 → Sat 03:00), the Saturday → Sunday
 * week wrap, and the "open 24/7" encoding (single period, open Sun 00:00, no close).
 */
export function isOpenAt(periods: OpeningPeriod[] | undefined, when: Date): boolean | null {
  if (!periods || periods.length === 0) return null;
  const t = mytMinuteOfWeek(when);

  for (const p of periods) {
    if (!p.close) return true; // 24/7
    const open = p.open.day * 1440 + p.open.hour * 60 + p.open.minute;
    let close = p.close.day * 1440 + p.close.hour * 60 + p.close.minute;
    if (close <= open) close += WEEK; // wraps past Saturday night
    if ((t >= open && t < close) || (t + WEEK >= open && t + WEEK < close)) return true;
  }
  return false;
}
