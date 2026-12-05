import "server-only";
import type { LatLng, RawPlace } from "./types";

/**
 * Fake Google responses for local development without API keys (GOOGLE_MOCK=1).
 * Never used on Vercel.
 */
const NAMES = [
  "Nasi Kandar Pelita",
  "Restoran Rebung",
  "Kopitiam Lama",
  "Village Park",
  "Hutong Dim Sum (Pork-Free)",
  "Bak Kut Teh Corner",
  "Sushi Tei",
  "Sate Kajang Hj Samuri",
  "The Social Bar",
  "Ayam Penyet AP",
  "Thai Odyssey",
  "Al-Amar Lebanese",
  "Seoul Garden",
  "Kenny Rogers",
  "Marini's Bistro",
];

export async function mockTextSearch(input: {
  textQuery: string;
  includedType: string;
  rect: { low: { latitude: number; longitude: number }; high: { latitude: number; longitude: number } };
}): Promise<RawPlace[]> {
  const { low, high } = input.rect;
  const cLat = (low.latitude + high.latitude) / 2;
  const cLng = (low.longitude + high.longitude) / 2;
  const span = (high.latitude - low.latitude) / 2;
  return NAMES.map((name, i) => {
    const a = (i / NAMES.length) * Math.PI * 2;
    const r = span * (0.2 + ((i * 37) % 70) / 100);
    return {
      id: `mock-${i}`,
      displayName: { text: input.includedType === "cafe" ? name.replace(/Restoran|Restaurant/, "Cafe") : name },
      shortFormattedAddress: `Jalan Mock ${i + 1}, Kuala Lumpur`,
      location: { latitude: cLat + Math.sin(a) * r, longitude: cLng + Math.cos(a) * r },
      types: input.includedType === "cafe" ? ["cafe"] : i === 8 ? ["restaurant", "bar"] : ["restaurant"],
      primaryType: input.includedType,
      googleMapsUri: "https://maps.google.com",
      businessStatus: "OPERATIONAL",
      rating: 3.6 + ((i * 13) % 14) / 10,
      userRatingCount: 40 + i * 211,
      priceLevel: ["PRICE_LEVEL_INEXPENSIVE", "PRICE_LEVEL_MODERATE"][i % 2],
      regularOpeningHours:
        i % 5 === 3 ? undefined : { periods: [{ open: { day: 0, hour: 0, minute: 0 } }] },
    };
  });
}

export async function mockRouteMatrix(origins: LatLng[], dests: LatLng[]) {
  const km = (a: LatLng, b: LatLng) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * 0.998) * 111;
  return origins.map((o) => dests.map((d) => Math.round(((km(o, d) * 1.4) / 30) * 3600 + 300)));
}
