import type { ReactNode } from "react";
import { MEALS, type MealIconKey } from "@/lib/meals";
import type { Meal } from "@/lib/types";

type IconProps = { size?: number; className?: string };

function Stroke({ size = 20, className, children, width = 2 }: IconProps & { children: ReactNode; width?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

export const Back = (p: IconProps) => <Stroke {...p} width={2.4}><path d="M15 6l-6 6 6 6" /></Stroke>;
export const ChevronRight = (p: IconProps) => <Stroke {...p} width={2.4}><path d="M9 6l6 6-6 6" /></Stroke>;
export const Close = (p: IconProps) => <Stroke {...p} width={2.4}><path d="M6 6l12 12M18 6L6 18" /></Stroke>;
export const Plus = (p: IconProps) => <Stroke {...p} width={2.6}><path d="M12 5v14M5 12h14" /></Stroke>;
export const ArrowRight = (p: IconProps) => <Stroke {...p} width={2.4}><path d="M5 12h14M13 6l6 6-6 6" /></Stroke>;
export const Share = (p: IconProps) => (
  <Stroke {...p}><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" /></Stroke>
);
export const Locate = (p: IconProps) => (
  <Stroke {...p}><circle cx="12" cy="12" r="3.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7.5" /></Stroke>
);
export const MapPin = (p: IconProps) => (
  <Stroke {...p}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Stroke>
);
export const Clock = (p: IconProps) => <Stroke {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Stroke>;
export const Check = (p: IconProps) => <Stroke {...p} width={2.6}><path d="M5 12.5l4.5 4.5L19 7.5" /></Stroke>;
export const Heart = (p: IconProps) => (
  <Stroke {...p} width={2.4}><path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z" /></Stroke>
);
export const Route = (p: IconProps) => (
  <Stroke {...p}><circle cx="6" cy="19" r="2.5" /><circle cx="18" cy="5" r="2.5" /><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5" /></Stroke>
);
export const Send = (p: IconProps) => <Stroke {...p}><path d="M3 11l18-8-8 18-2-8z" /></Stroke>;
export const Chat = (p: IconProps) => <Stroke {...p}><path d="M4 20l1.4-4.2A8 8 0 1 1 8.2 18.6z" /></Stroke>;
export const Pencil = (p: IconProps) => <Stroke {...p}><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" /></Stroke>;
export const Users = (p: IconProps) => (
  <Stroke {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></Stroke>
);
export const ExternalLink = (p: IconProps) => (
  <Stroke {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></Stroke>
);
export const Trash = (p: IconProps) => (
  <Stroke {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Stroke>
);
export const Sun = (p: IconProps) => (
  <Stroke {...p}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Stroke>
);
export const Moon = (p: IconProps) => <Stroke {...p}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></Stroke>;
export const Sunrise = (p: IconProps) => (
  <Stroke {...p}><path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 6v3M4.9 10.9l1.4 1.4M19.1 10.9l-1.4 1.4" /></Stroke>
);
export const Supper = (p: IconProps) => (
  <Stroke {...p}><path d="M17 15.5A6.5 6.5 0 1 1 8.5 7a5 5 0 0 0 8.5 8.5z" /><path d="M18 3v4M16 5h4" /></Stroke>
);

/** Filled star for ratings (the star character counts as emoji-like, so the UI draws it). */
export function Star({ size = 12, className }: IconProps) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
    </svg>
  );
}

const MEAL_ICONS: Record<MealIconKey, (p: IconProps) => ReactNode> = { sunrise: Sunrise, sun: Sun, moon: Moon, supper: Supper };

export function MealIcon({ meal, ...p }: IconProps & { meal: Meal }) {
  const key = MEALS.find((m) => m.key === meal)?.icon ?? "sun";
  const Icon = MEAL_ICONS[key];
  return <Icon {...p} />;
}

/** Pin + fork + spoon. `tile` puts it on the brand gradient square. */
export function LogoMark({ size = 28, variant = "plain", pin = "#D2410F", utensils = "#FFF6EE" }: {
  size?: number;
  variant?: "tile" | "plain";
  pin?: string;
  utensils?: string;
}) {
  const mark = (
    <svg aria-hidden="true" width={variant === "tile" ? size * 0.72 : size} height={variant === "tile" ? size * 0.72 : size} viewBox="0 0 48 48">
      <path d="M24 3C15.7 3 9 9.7 9 18c0 11 15 27 15 27s15-16 15-27C39 9.7 32.3 3 24 3z" fill={variant === "tile" ? "#FFF6EE" : pin} />
      <path
        d="M17.5 10v5M19.5 10v5M21.5 10v5M17.5 15q2 2.6 4 0M19.5 17v10M28.5 18v9"
        stroke={variant === "tile" ? "#D2410F" : utensils}
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cx="28.5" cy="13.5" rx="2.8" ry="3.8" fill="none" stroke={variant === "tile" ? "#D2410F" : utensils} strokeWidth="2.2" />
    </svg>
  );
  if (variant === "plain") return mark;
  return (
    <span
      className="inline-flex items-center justify-center bg-gradient-to-br from-brand-teh to-brand-cili"
      style={{ width: size, height: size, borderRadius: size * 0.25 }}
    >
      {mark}
    </span>
  );
}
