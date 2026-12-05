import { describe, expect, it } from "vitest";
import { THEME_KEY, parseThemePref, resolveTheme, themeScript } from "../theme";

describe("parseThemePref", () => {
  it("accepts the three known values", () => {
    expect(parseThemePref("light")).toBe("light");
    expect(parseThemePref("dark")).toBe("dark");
    expect(parseThemePref("system")).toBe("system");
  });
  it("falls back to system for missing or junk values", () => {
    expect(parseThemePref(null)).toBe("system");
    expect(parseThemePref("purple")).toBe("system");
    expect(parseThemePref("")).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("follows the system only when pref is system", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("themeScript", () => {
  it("is valid JS that reads the storage key and sets data-theme", () => {
    const src = themeScript();
    expect(() => new Function(src)).not.toThrow();
    expect(src).toContain(THEME_KEY);
    expect(src).toContain("data-theme");
    expect(src).toContain("theme-color");
  });
});
