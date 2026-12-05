/**
 * Heuristic "obviously not halal" check. Google has no halal attribute, so this only
 * removes places that advertise pork or alcohol in their name or Google type.
 * It is NOT a certification check.
 */

const SAFE_PHRASES = /\b(pork[\s-]*free|no[\s-]*pork|non[\s-]*pork|without[\s-]*pork)\b/gi;

const BLOCKED_NAME =
  /\b(pork|babi|bak\s*kut\s*teh|bak\s*kut|char\s*siu|char\s*siew|cha\s*siu|siew\s*yoke|siu\s*yuk|siu\s*yoke|non[\s-]*halal|beer|brewery|brewhouse|taproom|wine\s*bar)\b/i;

const BLOCKED_TYPES = new Set(["bar", "pub", "wine_bar", "night_club", "brewery", "brewpub", "liquor_store"]);

export function looksNonHalal(place: { name: string; types?: string[]; primaryType?: string }): boolean {
  const name = place.name.replace(SAFE_PHRASES, " ");
  if (BLOCKED_NAME.test(name)) return true;
  if (place.primaryType && BLOCKED_TYPES.has(place.primaryType)) return true;
  return (place.types ?? []).some((t) => BLOCKED_TYPES.has(t));
}
