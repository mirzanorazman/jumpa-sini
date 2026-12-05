import { describe, expect, it } from "vitest";
import { parseWhatsAppGroup, planShareTitle, whatsappGroupFromEnv, winnerShareLabel } from "../whatsapp-group";

describe("parseWhatsAppGroup", () => {
  it("accepts a standard chat.whatsapp.com invite link and normalizes query/trailing slash", () => {
    expect(parseWhatsAppGroup("https://chat.whatsapp.com/AbCdEfGh1234567890/", "Kopi Gang")).toEqual({
      url: "https://chat.whatsapp.com/AbCdEfGh1234567890",
      name: "Kopi Gang",
    });
    expect(parseWhatsAppGroup("  https://chat.whatsapp.com/AbCdEfGh1234567890?mode=ac_t  ")).toEqual({
      url: "https://chat.whatsapp.com/AbCdEfGh1234567890",
      name: null,
    });
  });

  it("rejects empty, non-https, wrong-host, or malformed URLs", () => {
    expect(parseWhatsAppGroup("")).toBeNull();
    expect(parseWhatsAppGroup(undefined, "Kopi Gang")).toBeNull();
    expect(parseWhatsAppGroup("http://chat.whatsapp.com/AbCdEfGh1234567890")).toBeNull();
    expect(parseWhatsAppGroup("https://wa.me/60123456789")).toBeNull();
    expect(parseWhatsAppGroup("https://evil.example/AbCdEfGh1234567890")).toBeNull();
    expect(parseWhatsAppGroup("https://chat.whatsapp.com/")).toBeNull();
    expect(parseWhatsAppGroup("https://chat.whatsapp.com/short")).toBeNull();
    expect(parseWhatsAppGroup("https://chat.whatsapp.com/a/b/cdefghijk")).toBeNull();
    expect(parseWhatsAppGroup("javascript:alert(1)")).toBeNull();
  });

  it("cleans and clamps the optional display name", () => {
    const parsed = parseWhatsAppGroup(
      "https://chat.whatsapp.com/AbCdEfGh1234567890",
      "   KL   Weekend   Makan   Squad   That   Has   A   Very   Long   Name   ",
    );
    expect(parsed?.name).toBe("KL Weekend Makan Squad That Has A Very L");
    expect(parseWhatsAppGroup("https://chat.whatsapp.com/AbCdEfGh1234567890", "   ")?.name).toBeNull();
  });

  it("reads from env object", () => {
    expect(
      whatsappGroupFromEnv({
        WHATSAPP_GROUP_URL: "https://chat.whatsapp.com/AbCdEfGh1234567890",
        WHATSAPP_GROUP_NAME: "Makan Crew",
      }),
    ).toEqual({
      url: "https://chat.whatsapp.com/AbCdEfGh1234567890",
      name: "Makan Crew",
    });
    expect(whatsappGroupFromEnv({})).toBeNull();
  });
});

describe("share labels", () => {
  const named = { url: "https://chat.whatsapp.com/AbCdEfGh1234567890", name: "Kopi Gang" };
  const unnamed = { url: "https://chat.whatsapp.com/AbCdEfGh1234567890", name: null };

  it("formats plan share card title", () => {
    expect(planShareTitle(named)).toBe("Share this plan to Kopi Gang");
    expect(planShareTitle(unnamed)).toBe("Share this plan to the group chat");
    expect(planShareTitle(null)).toBe("Share this plan to the group chat");
  });

  it("formats locked winner button label", () => {
    expect(winnerShareLabel(named)).toBe("Share to Kopi Gang");
    expect(winnerShareLabel(unnamed)).toBe("Share to group");
    expect(winnerShareLabel(null)).toBe("Share to group");
  });
});
