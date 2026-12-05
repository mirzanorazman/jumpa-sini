import { expect, it } from "vitest";
import { nearestArea } from "../areas";

it("names the closest quick-pick area", () => {
  expect(nearestArea({ lat: 3.072, lng: 101.52 })).toBe("Shah Alam");
  expect(nearestArea({ lat: 3.131, lng: 101.671 })).toBe("Bangsar");
});
