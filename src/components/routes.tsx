import { candidateDots, elbowPath, streetPath, type Pt } from "@/lib/stage";

/** Lines start at the avatar's edge (40 px circle + border), since they draw above Google's markers. */
const AVATAR_GAP = 22;
/** Routes aim at the selected/winner pin's round head (40×50 pin: centre 31 px above the tip, radius ~17) and stop at its edge. */
const PIN_HEAD_RISE = 31;
const PIN_HEAD_GAP = 19;

/** Decorative person → place lines (no real road geometry, by design). `drawKey` change replays the draw-in. */
export function RouteLines({
  routes,
  drawKey,
  stagger = 0,
  duration,
}: {
  routes: { from: Pt; to: Pt; color: string }[];
  drawKey: string;
  stagger?: number;
  /** Draw-in length in ms; defaults to the CSS 0.9 s. */
  duration?: number;
}) {
  return (
    <g key={drawKey}>
      {routes.map((r, i) => (
        <path
          key={i}
          d={elbowPath(r.from, { x: r.to.x, y: r.to.y - PIN_HEAD_RISE }, AVATAR_GAP, PIN_HEAD_GAP)}
          pathLength={100}
          className="js-route"
          fill="none"
          stroke={r.color}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.85}
          style={{ animationDelay: `${i * stagger}ms`, ...(duration ? { animationDuration: `${duration}ms` } : {}) }}
        />
      ))}
    </g>
  );
}

/** Dashed ring at the people's midpoint. `r` is cosmetic (~ the 3 km search ring at the current zoom), clamped to 40–90 px. */
export function MidpointRing({ at, r = 62, dot = true }: { at: Pt; r?: number; dot?: boolean }) {
  const radius = Math.min(90, Math.max(40, r));
  return (
    <g>
      <circle cx={at.x} cy={at.y} r={radius} fill="#FF6A24" opacity={0.1} />
      <circle cx={at.x} cy={at.y} r={radius} fill="none" stroke="#E2501C" strokeWidth={2} strokeDasharray="4 6" />
      {dot && <circle cx={at.x} cy={at.y} r={5} fill="#E2501C" />}
    </g>
  );
}

/** Path-finding theatre while the search request runs. Candidate dots are decorative, not the real results. */
export function SearchAnimation({
  people,
  center,
  seed,
}: {
  people: { at: Pt; color: string; id: string }[];
  center: Pt;
  seed: string;
}) {
  const dots = candidateDots(center, 60, 6, seed);
  const routes = people.length >= 2;
  return (
    <g>
      <circle className="js-ring" cx={center.x} cy={center.y} r={60} fill="none" stroke="#FF8A3B" strokeWidth={1.5} />
      <circle className="js-ring" cx={center.x} cy={center.y} r={60} fill="none" stroke="#FF8A3B" strokeWidth={1.5} style={{ animationDelay: "1.2s" }} />
      {routes &&
        people.map((p, i) => {
          const d = streetPath(p.at, center, p.id);
          const delay = { animationDelay: `${i * 150}ms` };
          return (
            <g key={p.id}>
              <path d={d} pathLength={100} className="js-route-loop" fill="none" stroke={p.color} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" opacity={0.35} style={delay} />
              <path
                d={d}
                pathLength={100}
                className="js-route-loop"
                fill="none"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ ...delay, stroke: `color-mix(in srgb, ${p.color} 45%, white)` }}
              />
            </g>
          );
        })}
      {dots.map((d, i) => (
        <circle key={i} className="js-pop" cx={d.x} cy={d.y} r={6} fill="#FF8A3B" stroke="#1C0D07" strokeWidth={2} style={{ animationDelay: `${i * 200}ms` }} />
      ))}
      {people.map((p) => (
        <circle key={`dot-${p.id}`} cx={p.at.x} cy={p.at.y} r={13} fill={p.color} stroke="#FFF6EE" strokeWidth={3} />
      ))}
    </g>
  );
}
