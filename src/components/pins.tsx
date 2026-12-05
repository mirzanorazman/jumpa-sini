import { initials } from "@/lib/stage";

/** Person avatar on the map. Box = the circle, so a centre anchor puts the circle on the point; the label hangs below. */
export function PersonPin({ name, label, color, you }: { name: string; label?: string; color: string; you: boolean }) {
  const who = you ? "You" : name;
  return (
    <div className="relative size-10">
      <span
        className="flex size-10 items-center justify-center rounded-full border-[3px] border-white text-[13px] font-extrabold text-white shadow-[0_4px_12px_rgba(0,0,0,0.25)]"
        style={{ background: color }}
      >
        {initials(name)}
      </span>
      <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded-full bg-pill px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-ink shadow-pill">
        {label ? `${who} · ${label}` : who}
      </span>
    </div>
  );
}

/** Teardrop place pin; its tip is the bottom-centre of the box. */
export function PlacePin({ rank, selected, winner }: { rank: number; selected: boolean; winner?: boolean }) {
  const big = selected || winner;
  const w = big ? 40 : 30;
  const hot = selected || winner;
  return (
    <svg width={w} height={w * 1.25} viewBox="0 0 40 50" aria-hidden="true" className="drop-shadow-[0_4px_8px_rgba(90,25,5,0.35)]">
      <path
        d="M20 2C10.6 2 3 9.4 3 18.6 3 31 20 48 20 48s17-17 17-29.4C37 9.4 29.4 2 20 2z"
        // The winner sits on the orange hero tint, where Cili would vanish, so it goes Kicap.
        style={{ fill: winner ? "#2A130A" : hot ? "#D2410F" : "var(--place-pin)" }}
        stroke="#fff"
        strokeWidth="3"
      />
      {winner ? (
        <g transform="translate(-4 -2)">
          <path d="M17.5 10v5M19.5 10v5M21.5 10v5M17.5 15q2 2.6 4 0M19.5 17v10M28.5 18v9" stroke="#FFB27A" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <ellipse cx="28.5" cy="13.5" rx="2.8" ry="3.8" fill="none" stroke="#FFB27A" strokeWidth="2.2" />
        </g>
      ) : (
        <text
          x="20"
          y="24"
          textAnchor="middle"
          fontSize="15"
          fontWeight="800"
          fontFamily="var(--font-jakarta), sans-serif"
          style={{ fill: hot ? "#FFF6EE" : "var(--place-pin-ink)" }}
        >
          {rank}
        </text>
      )}
    </svg>
  );
}
