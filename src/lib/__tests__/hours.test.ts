import { describe, expect, it } from "vitest";
import { isOpenAt } from "../hours";
import { mytToDate } from "../meals";
import type { OpeningPeriod } from "../types";

const p = (od: number, oh: number, cd: number, ch: number, om = 0, cm = 0): OpeningPeriod => ({
  open: { day: od, hour: oh, minute: om },
  close: { day: cd, hour: ch, minute: cm },
});

// 2026-12-04 is a Friday (day 5), 2026-12-05 Saturday (6), 2026-12-06 Sunday (0).
describe("isOpenAt", () => {
  it("returns null when hours are not listed", () => {
    expect(isOpenAt(undefined, mytToDate("2026-12-04", "12:30"))).toBeNull();
    expect(isOpenAt([], mytToDate("2026-12-04", "12:30"))).toBeNull();
  });

  it("checks a normal same-day period in KL time", () => {
    const lunchOnly = [p(5, 11, 5, 15)];
    expect(isOpenAt(lunchOnly, mytToDate("2026-12-04", "12:30"))).toBe(true);
    expect(isOpenAt(lunchOnly, mytToDate("2026-12-04", "19:30"))).toBe(false);
    expect(isOpenAt(lunchOnly, mytToDate("2026-12-04", "15:00"))).toBe(false); // close is exclusive
  });

  it("handles a mamak open past midnight for supper", () => {
    const mamak = [p(5, 18, 6, 3)]; // Fri 6pm → Sat 3am
    expect(isOpenAt(mamak, mytToDate("2026-12-04", "22:30"))).toBe(true);
    expect(isOpenAt(mamak, mytToDate("2026-12-05", "01:30"))).toBe(true);
    expect(isOpenAt(mamak, mytToDate("2026-12-05", "04:00"))).toBe(false);
  });

  it("handles Saturday night → Sunday morning week wrap", () => {
    const satLate = [p(6, 20, 0, 2)]; // Sat 8pm → Sun 2am
    expect(isOpenAt(satLate, mytToDate("2026-12-05", "23:00"))).toBe(true);
    expect(isOpenAt(satLate, mytToDate("2026-12-06", "01:00"))).toBe(true);
    expect(isOpenAt(satLate, mytToDate("2026-12-06", "03:00"))).toBe(false);
  });

  it("treats a single period with no close as 24/7", () => {
    expect(isOpenAt([{ open: { day: 0, hour: 0, minute: 0 } }], mytToDate("2026-12-04", "04:00"))).toBe(true);
  });

  it("is not fooled by UTC vs KL time", () => {
    // 7:30 am KL Friday is Thursday 23:30 UTC. Breakfast place opens Fri 7am KL.
    const breakfast = [p(5, 7, 5, 11)];
    expect(isOpenAt(breakfast, mytToDate("2026-12-04", "07:30"))).toBe(true);
  });
});
