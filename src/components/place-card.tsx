"use client";

import { useState } from "react";
import { mins } from "@/lib/client";
import { formatMealClock } from "@/lib/meals";
import type { Person, ShortlistPlace } from "@/lib/types";

export function PlaceCard({
  place,
  rank,
  people,
  myId,
  voters,
  voterNames,
  mealAt,
  canVote,
  winner,
  onVote,
}: {
  place: ShortlistPlace;
  rank: number;
  people: Person[];
  myId: string;
  voters: string[];
  voterNames: Record<string, string>;
  mealAt: string;
  canVote: boolean;
  winner: boolean;
  onVote: (on: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const mine = voters.includes(myId);
  const worst = Math.max(...people.map((p) => place.travel[p.id] ?? 0));

  return (
    <article
      className={`rounded-3xl border p-4 ${winner ? "border-accent bg-win" : "border-line bg-card"}`}
      aria-label={place.name}
    >
      <div className="flex gap-3">
        <div
          className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            winner ? "bg-accent text-accent-ink" : "bg-accent-soft"
          }`}
        >
          {winner ? "★" : rank}
        </div>
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <h3 className="font-semibold leading-snug">{place.name}</h3>
          <p className="mt-0.5 text-sm text-muted">
            {place.rating != null && (
              <>
                <span className="font-medium text-ink">★ {place.rating.toFixed(1)}</span> ({place.reviews.toLocaleString()})
              </>
            )}
            {place.priceLevel != null && place.priceLevel > 0 && <> · {"$".repeat(place.priceLevel)}</>}
          </p>
          <p className="truncate text-sm text-muted">{place.area}</p>
          <p className="mt-1 text-xs">
            {place.openAtMeal === true ? (
              <span className="text-accent">Open at {formatMealClock(mealAt)} ✓</span>
            ) : (
              <span className="text-warn">Hours not listed — check before going</span>
            )}
          </p>
        </button>
        {canVote ? (
          <button
            onClick={() => onVote(!mine)}
            aria-pressed={mine}
            aria-label={mine ? "Remove vote" : "Vote"}
            className={`flex min-h-12 min-w-14 shrink-0 flex-col items-center justify-center self-start rounded-2xl border text-sm font-semibold active:scale-95 ${
              mine ? "border-accent bg-accent text-accent-ink" : "border-line bg-bg"
            }`}
          >
            <span className="text-lg leading-none">👍</span>
            {voters.length}
          </button>
        ) : (
          voters.length > 0 && <div className="shrink-0 self-start text-sm font-semibold">👍 {voters.length}</div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {people.map((p) => {
          const s = place.travel[p.id];
          const isWorst = s === worst && people.length > 1;
          return (
            <span
              key={p.id}
              className={`rounded-full px-2.5 py-1 text-xs ${isWorst ? "bg-warn/15 text-warn" : "bg-bg text-muted"}`}
            >
              {p.id === myId ? "You" : p.name} {place.estimated ? "~" : ""}
              {mins(s)}
            </span>
          );
        })}
      </div>

      {voters.length > 0 && (
        <p className="mt-2 text-xs text-muted">👍 {voters.map((v) => (v === myId ? "You" : voterNames[v] ?? "?")).join(", ")}</p>
      )}

      {open && (
        <div className="mt-3 flex flex-col gap-2">
          {place.photo && (
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/photo?name=${encodeURIComponent(place.photo.name)}`}
                alt={place.name}
                className="aspect-[4/3] w-full rounded-2xl bg-line object-cover"
                loading="lazy"
              />
              {place.photo.author && (
                <figcaption className="mt-1 text-[11px] text-muted">
                  Photo:{" "}
                  {place.photo.authorUri ? (
                    <a href={place.photo.authorUri} target="_blank" rel="noreferrer" className="underline">
                      {place.photo.author}
                    </a>
                  ) : (
                    place.photo.author
                  )}{" "}
                  · Google Maps
                </figcaption>
              )}
            </figure>
          )}
          <a
            href={place.mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-12 items-center justify-center rounded-2xl border border-line bg-bg font-medium"
          >
            Open in Google Maps ↗
          </a>
        </div>
      )}
    </article>
  );
}
