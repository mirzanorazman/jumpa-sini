"use client";

import { useEffect, useRef } from "react";
import { formatMealClock } from "@/lib/meals";
import { driveRows, maxTravel } from "@/lib/stage";
import type { Person, ShortlistPlace } from "@/lib/types";
import { voterLine } from "@/lib/votes";
import { Check, Heart, Star } from "./icons";

export type ScrollRequest = { id: string; n: number } | null;

/** Horizontal scroll-snap rail of shortlist cards. The card most in view becomes selected. */
export function PlaceRail({
  shortlist,
  people,
  myId,
  votes,
  voterNames,
  mealAt,
  canVote,
  selectedId,
  winnerId,
  onSelect,
  onVote,
  onOpen,
  scrollTo,
}: {
  shortlist: ShortlistPlace[];
  people: Person[];
  myId: string;
  votes: Record<string, string[]>;
  voterNames: Record<string, string>;
  mealAt: string;
  canVote: boolean;
  selectedId: string | null;
  winnerId?: string | null;
  onSelect: (id: string) => void;
  onVote: (id: string, on: boolean) => void;
  onOpen: (id: string) => void;
  /** A new object (nonce) scrolls that card into view, even if it was the last one asked for. */
  scrollTo: ScrollRequest;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const selectRef = useRef(onSelect);
  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  const ids = shortlist.map((p) => p.placeId).join("|");
  useEffect(() => {
    const root = rail.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        const best = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        const id = (best?.target as HTMLElement | undefined)?.dataset.placeId;
        if (id) selectRef.current(id);
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-place-id]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);

  useEffect(() => {
    if (!scrollTo) return;
    rail.current
      ?.querySelector(`[data-place-id="${CSS.escape(scrollTo.id)}"]`)
      ?.scrollIntoView({ inline: "start", behavior: "smooth", block: "nearest" });
  }, [scrollTo]);

  const max = maxTravel(shortlist);
  const clock = formatMealClock(mealAt);

  return (
    <div ref={rail} className="no-scrollbar flex snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1">
      {shortlist.map((place, i) => {
        const selected = place.placeId === selectedId;
        const voters = votes[place.placeId] ?? [];
        const mine = voters.includes(myId);
        const rows = driveRows(place, people, myId, max);
        return (
          <article
            key={place.placeId}
            data-place-id={place.placeId}
            aria-label={place.name}
            className={`flex w-[290px] shrink-0 snap-start flex-col gap-2.5 rounded-[24px] border-[1.5px] bg-card p-3.5 shadow-[0_6px_20px_rgba(90,25,5,0.12)] transition-colors ${
              selected ? "border-brand-cili" : "border-line"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-[12px] text-[15px] font-extrabold ${
                  selected ? "bg-brand-cili text-santan" : "bg-chip text-chip-ink"
                }`}
              >
                {i + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <button type="button" onClick={() => onOpen(place.placeId)} className="truncate text-left text-[16px] leading-tight font-extrabold">
                  {place.name}
                </button>
                <p className="flex min-w-0 items-center gap-1 text-[12px] text-muted">
                  {place.rating != null && (
                    <>
                      <Star size={12} className="shrink-0 text-brand-teh" />
                      <span className="font-bold text-ink">{place.rating.toFixed(1)}</span>
                      <span className="shrink-0">({place.reviews.toLocaleString()})</span>
                    </>
                  )}
                  {place.priceLevel != null && place.priceLevel > 0 && (
                    <span className="shrink-0 whitespace-nowrap">· {"$".repeat(place.priceLevel)}</span>
                  )}
                  {place.area && <span className="min-w-0 truncate">· {place.area}</span>}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <p className={`min-w-0 flex-1 text-[12px] font-bold ${place.openAtMeal === true ? "text-ok" : "text-hot"}`}>
                {place.openAtMeal === true ? `Open at ${clock}` : "Hours not listed — check before going"}
              </p>
              {winnerId === place.placeId && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-ok/15 px-2 py-0.5 text-[11px] font-bold text-ok">
                  <Check size={12} /> Locked
                </span>
              )}
            </div>

            <ul className="flex flex-col gap-1.5">
              {rows.map((r) => (
                <li key={r.personId} className="flex items-center gap-2 text-[12px]">
                  <span className="w-14 shrink-0 truncate font-semibold">{r.label}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${r.pct}%`, background: r.longest ? "#D2410F" : r.color }}
                    />
                  </span>
                  <span className={`w-12 shrink-0 text-right ${r.longest ? "font-extrabold text-hot" : "font-semibold text-muted"}`}>
                    {r.text}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-auto flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-[12px] text-muted">{voterLine(voters, myId, voterNames)}</p>
              {canVote ? (
                <button
                  type="button"
                  onClick={() => onVote(place.placeId, !mine)}
                  aria-pressed={mine}
                  aria-label={mine ? `Remove your vote for ${place.name}` : `Vote for ${place.name}`}
                  className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-bold transition active:scale-95 ${
                    mine ? "bg-inverse text-inverse-ink" : "border-[1.5px] border-line bg-card text-ink"
                  }`}
                >
                  <Heart size={18} className={mine ? "text-inverse-icon" : "text-hot"} />
                  {voters.length}
                </button>
              ) : (
                voters.length > 0 && (
                  <span className="flex shrink-0 items-center gap-1 text-[13px] font-bold">
                    <Heart size={16} className="text-hot" />
                    {voters.length}
                  </span>
                )
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
