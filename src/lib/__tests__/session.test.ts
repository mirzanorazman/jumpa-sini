import { describe, expect, it } from "vitest";
import { passcodeMatches, passcodeVersion, signSession, verifySession } from "../session";

const secret = "test-secret-test-secret-test-secret";
const passcode = "jommakan";

async function token(overrides: Partial<{ iat: number; pv: string }> = {}) {
  return signSession(
    { deviceId: "dev1", name: "Haikal", pv: await passcodeVersion(passcode, secret), iat: Date.now(), ...overrides },
    secret,
  );
}

describe("session cookie", () => {
  it("round-trips", async () => {
    const s = await verifySession(await token(), { secret, passcode });
    expect(s?.name).toBe("Haikal");
    expect(s?.deviceId).toBe("dev1");
  });

  it("rejects a tampered payload", async () => {
    const t = await token();
    const [body, sig] = t.split(".");
    const forged = btoa(JSON.stringify({ deviceId: "x", name: "Evil", pv: "x", iat: Date.now() })).replace(/=+$/, "");
    expect(await verifySession(`${forged}.${sig}`, { secret, passcode })).toBeNull();
    expect(await verifySession(`${body}.AAAA${sig.slice(4)}`, { secret, passcode })).toBeNull();
  });

  it("logs everyone out when the passcode changes", async () => {
    const t = await token();
    expect(await verifySession(t, { secret, passcode: "newpasscode" })).toBeNull();
  });

  it("expires after 90 days", async () => {
    const t = await token({ iat: Date.now() - 91 * 24 * 3600 * 1000 });
    expect(await verifySession(t, { secret, passcode })).toBeNull();
  });

  it("rejects garbage", async () => {
    expect(await verifySession(undefined, { secret, passcode })).toBeNull();
    expect(await verifySession("nope", { secret, passcode })).toBeNull();
  });
});

describe("passcodeMatches", () => {
  it("ignores case and surrounding spaces (typed on phones)", () => {
    expect(passcodeMatches("  JomMakan ", passcode)).toBe(true);
    expect(passcodeMatches("jommakan2", passcode)).toBe(false);
  });
});
