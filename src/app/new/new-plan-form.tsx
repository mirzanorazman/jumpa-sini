"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MealIcon } from "@/components/icons";
import { Button, Chip, ErrorText } from "@/components/ui";
import { api } from "@/lib/client";
import { CUISINES, MEALS, addDays, type planDefaults } from "@/lib/meals";
import type { Kind, Meal } from "@/lib/types";

function dayLabel(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", timeZone: "UTC" });
}

export function NewPlanForm({ defaults }: { defaults: ReturnType<typeof planDefaults> }) {
  const router = useRouter();
  const today = defaults.today;
  const [meal, setMeal] = useState<Meal>(defaults.meal);
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time);
  const [kind, setKind] = useState<Kind>("restaurant");
  const [cuisine, setCuisine] = useState("any");
  const [includeNonHalal, setIncludeNonHalal] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function pickMeal(m: Meal) {
    setMeal(m);
    setTime(MEALS.find((x) => x.key === m)!.defaultTime);
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>("/api/plans", {
        method: "POST",
        json: { meal, date, time, kind, cuisine, includeNonHalal: kind === "restaurant" && includeNonHalal },
      });
      router.replace(`/p/${id}?new=1`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const days = today ? Array.from({ length: 7 }, (_, i) => addDays(today, i)) : [];

  return (
    <main className="flex flex-col gap-6">
      <header className="flex items-center gap-2">
        <Link href="/" className="-ml-2 min-h-10 px-2 py-2 text-2xl" aria-label="Back">
          ‹
        </Link>
        <h1 className="text-2xl font-bold tracking-tight">New plan</h1>
      </header>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-muted">Meal</h2>
        <div className="grid grid-cols-4 gap-2">
          {MEALS.map((m) => (
            <button
              key={m.key}
              onClick={() => pickMeal(m.key)}
              aria-pressed={meal === m.key}
              className={`flex min-h-16 flex-col items-center justify-center rounded-2xl border text-sm ${
                meal === m.key ? "border-accent bg-accent-soft font-semibold" : "border-line bg-card"
              }`}
            >
              <MealIcon meal={m.key} size={24} />
              {m.label}
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-muted">When</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {days.map((d) => (
            <Chip key={d} active={date === d} onClick={() => setDate(d)}>
              <span className="whitespace-nowrap">{dayLabel(d, today)}</span>
            </Chip>
          ))}
        </div>
        <label className="flex items-center justify-between rounded-2xl border border-line bg-card px-4">
          <span>Time</span>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="min-h-12 bg-transparent text-right text-base font-semibold outline-none"
          />
        </label>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-muted">Type</h2>
        <div className="grid grid-cols-2 gap-2">
          {(["restaurant", "cafe"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              aria-pressed={kind === k}
              className={`min-h-14 rounded-2xl border text-base ${
                kind === k ? "border-accent bg-accent-soft font-semibold" : "border-line bg-card"
              }`}
            >
              {k === "restaurant" ? "🍜 Restaurant" : "☕ Cafe"}
            </button>
          ))}
        </div>
        {kind === "restaurant" && !includeNonHalal && (
          <p className="text-xs text-muted">Restaurants: halal-leaning search. Not JAKIM-verified.</p>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-muted">Cuisine</h2>
        <div className="flex flex-wrap gap-2">
          {CUISINES.map((c) => (
            <Chip key={c.key} active={cuisine === c.key} onClick={() => setCuisine(c.key)}>
              {c.label}
            </Chip>
          ))}
        </div>
      </section>

      {kind === "restaurant" && (
        <section>
          {!more ? (
            <button className="min-h-10 text-sm text-muted underline" onClick={() => setMore(true)}>
              More options
            </button>
          ) : (
            <label className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
              <input
                type="checkbox"
                checked={includeNonHalal}
                onChange={(e) => setIncludeNonHalal(e.target.checked)}
                className="size-5 accent-[var(--accent)]"
              />
              Include non-halal places for this plan
            </label>
          )}
        </section>
      )}

      <ErrorText>{error}</ErrorText>
      <Button onClick={submit} disabled={busy || !date} className="min-h-14 text-lg">
        {busy ? "Creating…" : "Create plan"}
      </Button>
    </main>
  );
}
