export type ThemePref = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_KEY = "js-theme";
export const THEME_COLORS: Record<ResolvedTheme, string> = { light: "#FF7A2E", dark: "#1F0E07" };

export function parseThemePref(raw: string | null): ThemePref {
  return raw === "light" || raw === "dark" || raw === "system" ? raw : "system";
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): ResolvedTheme {
  if (pref === "system") return systemDark ? "dark" : "light";
  return pref;
}

/** Inline <head> script: applies the saved theme before first paint. Must never throw. */
export function themeScript(): string {
  return `(function(){try{var p=null;try{p=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}
if(p!=="light"&&p!=="dark")p=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
var d=document.documentElement;d.setAttribute("data-theme",p);
var c=${JSON.stringify(THEME_COLORS)};var ms=document.querySelectorAll('meta[name="theme-color"]');
for(var i=0;i<ms.length;i++){ms[i].removeAttribute("media");ms[i].setAttribute("content",c[p]);}}catch(e){}})()`;
}
