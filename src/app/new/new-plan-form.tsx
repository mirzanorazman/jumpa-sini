"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Clock, Close, MealIcon } from "@/components/icons";
import { StaticMapBackdrop } from "@/components/static-map";
import { Button, Chip, ErrorText } from "@/components/ui";
import { api } from "@/lib/client";
import { CUISINES, MEALS, addDays, formatClock, type planDefaults } from "@/lib/meals";
import type { Kind, Meal } from "@/lib/types";

function dayLabel(date: string, today: string) {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", timeZone: "UTC" });
}

function clockLabel(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return formatClock(h, m);
}

const label = "text-[13px] font-bold text-muted";

export function NewPlanForm({ defaults }: { defaults: ReturnType<typeof planDefaults> }) {
  const router = useRouter();
  const today = defaults.today;
  const [meal, setMeal] = useState<Meal>(defaults.meal);
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time);
  const [kind, setKind] = useState<Kind>("restaurant");
  const [cuisine, setCuisine] = useState("any");
  const [includeNonHalal, setIncludeNonHalal] = useState(false);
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
    <>
      <StaticMapBackdrop dim />
      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col pt-[max(env(safe-area-inset-top),44px)]">
        <section className="flex flex-1 flex-col gap-4 rounded-t-[30px] bg-sheet px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),20px)]">
          <div className="mx-auto h-[5px] w-10 rounded-full bg-line" />
          <div className="flex items-center justify-between">
            <h1 className="font-display text-[28px] font-extrabold tracking-tight">Makan apa?</h1>
            <Link href="/" aria-label="Close" className="flex size-11 items-center justify-center rounded-full bg-card">
              <Close size={18} />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {MEALS.map((m) => {
              const on = meal === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => pickMeal(m.key)}
                  aria-pressed={on}
                  className={`flex min-h-16 items-center gap-2.5 rounded-[18px] border-[1.5px] px-3 text-left transition active:scale-[0.98] ${
                    on ? "border-inverse bg-inverse text-inverse-ink" : "border-line bg-card text-ink"
                  }`}
                >
                  <MealIcon meal={m.key} size={24} className={on ? "text-inverse-icon" : "text-hot"} />
                  <span className="flex flex-col">
                    <span className="text-[15px] font-bold">{m.label}</span>
                    <span className={`text-xs ${on ? "opacity-80" : "text-muted"}`}>{clockLabel(m.defaultTime)}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2">
            <span className={label}>When</span>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {days.map((d) => (
                <Chip key={d} active={date === d} onClick={() => setDate(d)}>
                  <span className="whitespace-nowrap">{dayLabel(d, today)}</span>
                </Chip>
              ))}
            </div>
            <label className="flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-line bg-card px-4">
              <Clock size={18} className="text-hot" />
              <span className="flex-1 text-[15px] font-semibold">Time</span>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="min-h-11 bg-transparent text-right text-base font-bold text-ink outline-none"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <span className={label}>Where</span>
            <div className="grid grid-cols-2 gap-1 rounded-[18px] bg-chip/60 p-1">
              {(["cafe", "restaurant"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  aria-pressed={kind === k}
                  className={`min-h-11 rounded-[14px] text-[15px] ${
                    kind === k ? "bg-card font-bold text-ink shadow-[0_2px_8px_rgba(90,25,5,0.12)]" : "font-semibold text-muted"
                  }`}
                >
                  {k === "cafe" ? "Cafe" : "Restaurant"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className={label}>Craving</span>
            <div className="flex flex-wrap gap-1.5">
              {CUISINES.map((c) => (
                <Chip key={c.key} active={cuisine === c.key} onClick={() => setCuisine(c.key)}>
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>

          {kind === "restaurant" && (
            <button
              type="button"
              role="switch"
              aria-checked={includeNonHalal}
              onClick={() => setIncludeNonHalal((v) => !v)}
              className="flex items-center justify-between gap-3 rounded-[18px] border border-line bg-card px-3.5 py-3 text-left"
            >
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-bold">Include non-halal places</span>
                <span className="text-xs text-muted">
                  {includeNonHalal ? "All restaurants, for this plan only." : "Off: halal-leaning search. Not JAKIM-verified."}
                </span>
              </span>
              <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${includeNonHalal ? "bg-brand-cili" : "bg-line"}`}>
                <span
                  className={`absolute top-[3px] size-[22px] rounded-full bg-white shadow transition-all ${
                    includeNonHalal ? "left-[23px]" : "left-[3px]"
                  }`}
                />
              </span>
            </button>
          )}

          <ErrorText>{error}</ErrorText>
          <div className="sticky bottom-[max(env(safe-area-inset-bottom),12px)] mt-auto pt-2">
            <Button size="lg" onClick={submit} disabled={busy || !date} className="w-full">
              {busy ? "Creating…" : "Create plan"}
              {!busy && <ArrowRight size={20} />}
            </Button>
          </div>
        </section>
      </main>
    </>
  );
}
