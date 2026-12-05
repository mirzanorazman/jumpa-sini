import { describe, expect, it } from "vitest";
import { config } from "../../proxy";

// Next treats the matcher as a full-path regex.
const gated = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);

describe("proxy matcher", () => {
  it("lets logged-out visitors load the login page's static assets", () => {
    expect(gated("/street-map.svg")).toBe(false);
    expect(gated("/street-map-dark.svg")).toBe(false);
    expect(gated("/favicon.ico")).toBe(false);
    expect(gated("/apple-icon.png")).toBe(false);
  });
  it("still gates the app pages", () => {
    expect(gated("/")).toBe(true);
    expect(gated("/p/abc123")).toBe(true);
    expect(gated("/new")).toBe(true);
  });
});
