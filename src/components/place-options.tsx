"use client";

import { Chip } from "@/components/ui";
import { CUISINES } from "@/lib/meals";
import type { Kind } from "@/lib/types";

export type PlaceSettings = { kind: Kind; cuisine: string; includeNonHalal: boolean };

const label = "text-[13px] font-bold text-muted";

/** Where (cafe / restaurant), Craving, and the restaurant-only halal switch. Used by New plan and Change plan. */
export function PlaceOptions({ value, onChange }: { value: PlaceSettings; onChange: (v: PlaceSettings) => void }) {
  const { kind, cuisine, includeNonHalal } = value;
  return (
    <>
      <div className="flex flex-col gap-2">
        <span className={label}>Where</span>
        <div className="grid grid-cols-2 gap-1 rounded-[18px] bg-chip/60 p-1">
          {(["cafe", "restaurant"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onChange({ ...value, kind: k })}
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
            <Chip key={c.key} active={cuisine === c.key} onClick={() => onChange({ ...value, cuisine: c.key })}>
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
          onClick={() => onChange({ ...value, includeNonHalal: !includeNonHalal })}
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
    </>
  );
}
