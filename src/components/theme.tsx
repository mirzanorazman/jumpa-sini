"use client";

import { useSyncExternalStore } from "react";
import { THEME_COLORS, THEME_KEY, parseThemePref, resolveTheme, type ResolvedTheme, type ThemePref } from "@/lib/theme";

const EVENT = "js-theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readPref(): ThemePref {
  try {
    return parseThemePref(localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

function systemDark() {
  return typeof window !== "undefined" && !!window.matchMedia?.(DARK_QUERY).matches;
}

function apply(pref: ThemePref) {
  const resolved = resolveTheme(pref, systemDark());
  document.documentElement.setAttribute("data-theme", resolved);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.removeAttribute("media");
    m.setAttribute("content", THEME_COLORS[resolved]);
  });
}

function subscribe(cb: () => void) {
  const mq = window.matchMedia?.(DARK_QUERY);
  const onSystem = () => {
    if (readPref() === "system") apply("system");
    cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onSystem);
  mq?.addEventListener("change", onSystem);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onSystem);
    mq?.removeEventListener("change", onSystem);
  };
}

// Snapshot is a primitive string so useSyncExternalStore can compare it.
const snapshot = () => `${readPref()}|${resolveTheme(readPref(), systemDark())}`;
const serverSnapshot = () => "system|light";

export function useTheme(): {
  pref: ThemePref;
  resolved: ResolvedTheme;
  setPref: (p: ThemePref) => void;
  toggle: () => void;
} {
  const [pref, resolved] = useSyncExternalStore(subscribe, snapshot, serverSnapshot).split("|") as [
    ThemePref,
    ResolvedTheme,
  ];
  const setPref = (p: ThemePref) => {
    try {
      localStorage.setItem(THEME_KEY, p);
    } catch {}
    apply(p);
    window.dispatchEvent(new Event(EVENT));
  };
  return { pref, resolved, setPref, toggle: () => setPref(resolved === "dark" ? "light" : "dark") };
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolved, toggle } = useTheme();
  const dark = resolved === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={`flex size-11 shrink-0 items-center justify-center rounded-full bg-pill text-ink shadow-pill transition active:scale-95 ${className}`}
    >
      {dark ? (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
        </svg>
      )}
    </button>
  );
}
