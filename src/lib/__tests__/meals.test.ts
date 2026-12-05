import { describe, expect, it } from "vitest";
import { MEALS } from "../meals";

describe("MEALS", () => {
  it("uses icon keys, not emoji", () => {
    expect(MEALS.map((m) => m.icon)).toEqual(["sunrise", "sun", "moon", "supper"]);
    for (const m of MEALS) expect(JSON.stringify(m)).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
