import { Check } from "@/components/icons";
import { searchCopy } from "@/lib/search-copy";
import type { Kind } from "@/lib/types";

/** Bottom card while POST /search runs. `step` is the step in progress; earlier ones show a tick. `done` ticks all. */
export function SearchCard({
  people,
  kind,
  mealAt,
  midLabel,
  step,
  done,
  leaving,
}: {
  people: number;
  kind: Kind;
  mealAt: string;
  midLabel: string;
  step: 1 | 2 | 3;
  done: boolean;
  leaving?: boolean;
}) {
  const { headline, steps } = searchCopy({ people, kind, mealAt, midLabel });
  return (
    <section
      aria-live="polite"
      className={`fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-md px-3 pb-[max(env(safe-area-inset-bottom),12px)] ${leaving ? "js-fade-out" : "js-fade-in"}`}
    >
      <div className="flex flex-col gap-3.5 rounded-[28px] bg-kicap p-5 text-santan shadow-[0_-12px_40px_rgba(0,0,0,0.35)]">
        <span className="js-blink text-[12px] font-extrabold tracking-[0.14em] text-brand-kuih uppercase">Tengah cari…</span>
        <h1 className="font-display text-[26px] leading-[1.05] font-extrabold tracking-tight">{headline}</h1>
        <div className="h-1.5 overflow-hidden rounded-full bg-santan/15">
          <div className="js-bar h-full rounded-full bg-brand-gradient" />
        </div>
        <ol className="flex flex-col gap-2.5">
          {steps.map((text, i) => {
            const n = i + 1;
            const ticked = done || n < step;
            const current = !done && n === step;
            return (
              <li key={n} className={`flex items-center gap-2.5 text-[14px] font-semibold ${ticked || current ? "" : "opacity-50"}`}>
                <span className="flex size-6 shrink-0 items-center justify-center">
                  {ticked ? (
                    <Check size={18} className="text-[#4ADE9B]" />
                  ) : (
                    <span className={`size-2.5 rounded-full bg-brand-kuih ${current ? "js-blink" : "opacity-50"}`} />
                  )}
                </span>
                {text}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
