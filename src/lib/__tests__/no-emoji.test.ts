import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The UI uses icons, never emoji (spec §2). WhatsApp share text lives in src/lib/share-text.ts and is exempt.
const ROOTS = ["src/app", "src/components"];
const PICTO = /\p{Extended_Pictographic}/u;

function offenders(): string[] {
  const out: string[] = [];
  for (const root of ROOTS) {
    for (const rel of readdirSync(root, { recursive: true }) as string[]) {
      if (!rel.endsWith(".tsx")) continue;
      const file = join(root, rel);
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (PICTO.test(line)) out.push(`${file}:${i + 1}: ${line.trim()}`);
        });
    }
  }
  return out;
}

describe("no emoji in UI", () => {
  it("has no pictographic characters in src/app or src/components .tsx files", () => {
    expect(offenders()).toEqual([]);
  });
  it("would catch one", () => {
    expect(PICTO.test("Vote 👍")).toBe(true);
    expect(PICTO.test("Hours not listed — check before going · 5 left…")).toBe(false);
  });
});
