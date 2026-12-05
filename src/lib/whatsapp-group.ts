export type WhatsAppGroup = {
  /** Normalized https://chat.whatsapp.com/<inviteCode> link. */
  url: string;
  /** Optional display name from WHATSAPP_GROUP_NAME. */
  name: string | null;
};

const INVITE_CODE = /^[A-Za-z0-9_-]{8,}$/;

/**
 * Parse and validate WHATSAPP_GROUP_URL + WHATSAPP_GROUP_NAME.
 * Only accepts https://chat.whatsapp.com/<inviteCode> so a misconfigured env var
 * can never inject an arbitrary link. Returns null when unset or invalid.
 */
export function parseWhatsAppGroup(rawUrl?: string | null, rawName?: string | null): WhatsAppGroup | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.hostname.toLowerCase() !== "chat.whatsapp.com") {
    return null;
  }
  const code = parsed.pathname.replace(/^\/+|\/+$/g, "");
  if (!INVITE_CODE.test(code)) return null;

  const name = rawName?.replace(/\s+/g, " ").trim().slice(0, 40) || null;
  return {
    url: `https://chat.whatsapp.com/${code}`,
    name,
  };
}

/** Read the optional default WhatsApp group from server environment variables. */
export function whatsappGroupFromEnv(env: Record<string, string | undefined> = process.env): WhatsAppGroup | null {
  return parseWhatsAppGroup(env.WHATSAPP_GROUP_URL, env.WHATSAPP_GROUP_NAME);
}

/** Heading for the gathering share card and share sheet primary action. */
export function planShareTitle(group: WhatsAppGroup | null | undefined): string {
  return group?.name ? `Share this plan to ${group.name}` : "Share this plan to the group chat";
}

/** Label for the locked-card winner share button. */
export function winnerShareLabel(group: WhatsAppGroup | null | undefined): string {
  return group?.name ? `Share to ${group.name}` : "Share to group";
}
