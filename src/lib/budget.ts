import type { Store } from "./store";

/**
 * Hard caps kept below Google's free monthly allowance (see docs/google-maps-setup.md).
 * Daily cap = 1/10 of monthly, so a runaway bug can't burn the month in an afternoon.
 */
export const MONTHLY_LIMITS = {
  textSearch: 900, // Places Text Search Enterprise — 1,000 free
  matrixElements: 4500, // Route Matrix Pro — 5,000 free
  photos: 900, // Place Photos — 1,000 free
} as const;

export type BudgetKind = keyof typeof MONTHLY_LIMITS;

function keys(kind: BudgetKind, now: Date) {
  // Google bills per calendar month in Pacific time; UTC is close enough given the margin.
  const month = now.toISOString().slice(0, 7);
  const day = now.toISOString().slice(0, 10);
  return { month: `budget:${kind}:m:${month}`, day: `budget:${kind}:d:${day}` };
}

/**
 * Reserve `amount` units. Returns false (and reserves nothing) if it would exceed
 * either the monthly or daily cap.
 */
export async function tryConsume(store: Store, kind: BudgetKind, amount: number, now = new Date()): Promise<boolean> {
  if (amount <= 0) return true;
  const monthly = MONTHLY_LIMITS[kind];
  const daily = Math.ceil(monthly / 10);
  const k = keys(kind, now);
  const m = await store.incrby(k.month, amount, 40 * 24 * 3600);
  const d = await store.incrby(k.day, amount, 2 * 24 * 3600);
  if (m > monthly || d > daily) {
    await store.incrby(k.month, -amount);
    await store.incrby(k.day, -amount);
    return false;
  }
  return true;
}

export async function usage(store: Store, now = new Date()) {
  const out: Record<string, { month: number; day: number; monthlyLimit: number; dailyLimit: number }> = {};
  for (const kind of Object.keys(MONTHLY_LIMITS) as BudgetKind[]) {
    const k = keys(kind, now);
    out[kind] = {
      month: (await store.get<number>(k.month)) ?? 0,
      day: (await store.get<number>(k.day)) ?? 0,
      monthlyLimit: MONTHLY_LIMITS[kind],
      dailyLimit: Math.ceil(MONTHLY_LIMITS[kind] / 10),
    };
  }
  return out;
}
