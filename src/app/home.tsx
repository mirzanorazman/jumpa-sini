"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ChevronRight, LogoMark, MealIcon, Plus } from "@/components/icons";
import { StaticMapBackdrop } from "@/components/static-map";
import { ThemeToggle } from "@/components/theme";
import { Pill } from "@/components/ui";
import { YouSheet } from "@/components/you-sheet";
import { api } from "@/lib/client";
import { cuisineLabel, formatMealTime, mealLabel } from "@/lib/meals";
import { initials } from "@/lib/stage";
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

const DARK_TILE: Meal[] = ["dinner", "supper"];

export function Home() {
  const [plans, setPlans] = useState<Row[] | null>(null);
  const [me, setMe] = useState<{ name: string } | null>(null);
  const [error, setError] = useState("");
  const [youOpen, setYouOpen] = useState(false);

  useEffect(() => {
    api<{ plans: Row[] }>("/api/plans")
      .then((d) => setPlans(d.plans))
      .catch((e) => setError(e.message));
    api<{ name: string }>("/api/me").then(setMe).catch(() => {});
  }, []);

  return (
    <>
      <StaticMapBackdrop />
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 h-40 bg-gradient-to-b from-brand-teh/35 to-transparent" />
      <svg aria-hidden="true" width="120" height="120" viewBox="0 0 120 120" className="pointer-events-none fixed top-[170px] left-1/2 -translate-x-1/2">
        <circle className="js-ring" cx="60" cy="60" r="40" fill="#2563EB" opacity="0.18" />
        <circle cx="60" cy="60" r="30" fill="#2563EB" opacity="0.14" />
        <circle cx="60" cy="60" r="10" fill="#2563EB" stroke="#fff" strokeWidth="4" />
      </svg>

      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col">
        <header className="flex items-center gap-2 px-4 pt-[max(env(safe-area-inset-top),16px)] pb-4">
          <Pill className="mr-auto pl-2.5">
            <LogoMark size={24} />
            <span className="font-display text-[17px] font-extrabold tracking-tight">Jumpa Sini</span>
          </Pill>
          <ThemeToggle />
          {me && (
            <button
              type="button"
              onClick={() => setYouOpen(true)}
              className="flex min-h-11 items-center gap-2 rounded-full bg-pill pr-1.5 pl-3.5 text-sm font-semibold text-ink shadow-pill"
            >
              Hi, {me.name}
              <span className="flex size-8 items-center justify-center rounded-full bg-[#2563EB] text-[13px] font-bold text-white">
                {initials(me.name)}
              </span>
            </button>
          )}
        </header>

        <section className="mt-[min(28vh,240px)] flex flex-1 flex-col gap-3.5 rounded-t-[30px] bg-sheet px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),24px)] shadow-[0_-12px_40px_rgba(90,25,5,0.18)]">
          <div className="mx-auto h-[5px] w-10 rounded-full bg-line" />
          <div className="flex items-baseline justify-between">
            <h1 className="font-display text-[30px] font-extrabold tracking-tight">Makan plans</h1>
            {plans && <span className="text-[13px] font-semibold text-muted">{plans.length} active</span>}
          </div>

          <Link
            href="/new"
            className="flex items-center gap-3.5 rounded-[22px] bg-brand-gradient px-[18px] py-4 text-santan shadow-brand active:scale-[0.99]"
          >
            <span className="flex size-11 items-center justify-center rounded-[14px] bg-santan/20">
              <Plus size={22} />
            </span>
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[19px] font-extrabold">Start a new plan</span>
              <span className="text-[13px] font-semibold opacity-95">Pick a meal, drop the link in the chat</span>
            </span>
          </Link>

          {error && <p className="text-sm font-semibold text-danger">{error}</p>}
          {plans === null && !error && <p className="text-muted">Loading…</p>}
          {plans?.length === 0 && (
            <p className="rounded-[20px] border border-line bg-card p-4 text-center text-muted">
              No plans yet. Start one and drop the link in the chat.
            </p>
          )}

          <ul className="flex flex-col gap-2.5">
            {plans?.map((p) => {
              const dark = DARK_TILE.includes(p.meal);
              return (
                <li key={p.id}>
                  <Link
                    href={`/p/${p.id}`}
                    className="flex items-center gap-3 rounded-[20px] border border-line bg-card p-3 active:scale-[0.99]"
                  >
                    <span
                      className={`flex size-12 shrink-0 items-center justify-center rounded-[15px] ${
                        dark ? "bg-inverse text-inverse-icon" : "bg-chip text-hot"
                      }`}
                    >
                      <MealIcon meal={p.meal} size={24} />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[15px] font-bold">
                        {mealLabel(p.meal)} · {formatMealTime(p.mealAt)}
                      </span>
                      <span className="truncate text-[13px] text-muted">
                        {p.kind === "cafe" ? "Cafe" : "Restaurant"}
                        {p.cuisine !== "any" ? ` · ${cuisineLabel(p.cuisine)}` : ""} · by {p.createdByName}
                      </span>
                      {p.status === "locked" ? (
                        <span className="flex items-center gap-1 truncate text-[13px] font-bold text-ok">
                          <Check size={14} /> Locked · {p.lockedName ?? "No place"}
                        </span>
                      ) : (
                        <span className="text-[12px] font-bold text-hot">
                          {p.joined} in · {p.voted} voted
                        </span>
                      )}
                    </span>
                    <ChevronRight size={18} className="shrink-0 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </main>

      {me && <YouSheet open={youOpen} onClose={() => setYouOpen(false)} name={me.name} onSaved={(name) => setMe({ name })} />}
    </>
  );
}
