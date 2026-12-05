"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MealIcon } from "@/components/icons";
import { Card } from "@/components/ui";
import { api } from "@/lib/client";
import { MEALS, cuisineLabel, formatMealTime } from "@/lib/meals";
import type { Meal } from "@/lib/types";

type Row = {
  id: string;
  meal: Meal;
  mealAt: string;
  kind: "cafe" | "restaurant";
  cuisine: string;
  status: "open" | "locked";
  createdByName: string;
  joined: number;
  voted: number;
  lockedName: string | null;
};

export function Home() {
  const [plans, setPlans] = useState<Row[] | null>(null);
  const [me, setMe] = useState<{ name: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ plans: Row[] }>("/api/plans")
      .then((d) => setPlans(d.plans))
      .catch((e) => setError(e.message));
    api<{ name: string }>("/api/me").then(setMe).catch(() => {});
  }, []);

  async function rename() {
    const name = prompt("Your display name", me?.name ?? "");
    if (!name) return;
    try {
      setMe(await api("/api/me", { method: "PATCH", json: { name } }));
    } catch (e) {
      alert((e as Error).message);
    }
  }

  return (
    <main className="flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">📍 Jumpa Sini</h1>
        {me && (
          <button onClick={rename} className="min-h-10 rounded-full border border-line bg-card px-3 text-sm">
            Hi, {me.name} ✎
          </button>
        )}
      </header>

      <Link
        href="/new"
        className="flex min-h-16 items-center justify-center rounded-3xl bg-accent text-lg font-semibold text-accent-ink active:scale-[0.98]"
      >
        + New plan
      </Link>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Active plans</h2>
        {error && <p className="text-danger">{error}</p>}
        {plans === null && !error && <p className="text-muted">Loading…</p>}
        {plans?.length === 0 && (
          <Card className="text-center text-muted">No plans yet. Start one and drop the link in the chat.</Card>
        )}
        {plans?.map((p) => {
          const meal = MEALS.find((m) => m.key === p.meal)!;
          return (
            <Link key={p.id} href={`/p/${p.id}`} className="active:scale-[0.99]">
              <Card className="flex items-center gap-3">
                <MealIcon meal={p.meal} size={28} className="text-hot" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">
                    {meal.label} · {formatMealTime(p.mealAt)}
                  </div>
                  <div className="truncate text-sm text-muted">
                    {p.kind === "cafe" ? "Cafe" : "Restaurant"}
                    {p.cuisine !== "any" ? ` · ${cuisineLabel(p.cuisine)}` : ""} · by {p.createdByName}
                  </div>
                  <div className="mt-1 text-sm">
                    {p.status === "locked" ? (
                      <span className="font-medium text-accent">✓ {p.lockedName ?? "Locked"}</span>
                    ) : (
                      <span>
                        {p.joined} joined · {p.voted} voted
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-muted">›</div>
              </Card>
            </Link>
          );
        })}
      </section>
    </main>
  );
}
