import { describe, expect, it } from "vitest";
import { AREAS } from "../areas";
import { inServiceArea } from "../service-area";

describe("inServiceArea", () => {
  it.each([
    ["KLCC", 3.1579, 101.7123],
    ["Putrajaya", 2.926, 101.696],
    ["KLIA", 2.7456, 101.7072],
    ["Sabak Bernam", 3.77, 100.99],
    ["Kuala Kubu Bharu", 3.566, 101.659],
    ["Semenyih", 2.95, 101.84],
    ["Pulau Ketam", 3.023, 101.255],
  ])("accepts %s", (_, lat, lng) => {
    expect(inServiceArea({ lat, lng })).toBe(true);
  });

  it("accepts every quick-pick area", () => {
    for (const a of AREAS) expect(inServiceArea(a.loc), a.name).toBe(true);
  });

  it.each([
    ["Perlis", 6.44, 100.2],
    ["Ipoh", 4.597, 101.09],
    ["Seremban", 2.7258, 101.9424],
    ["Nilai", 2.8196, 101.7976],
    ["Bentong", 3.522, 101.909],
    ["Port Dickson", 2.52, 101.8],
    ["Melaka", 2.19, 102.25],
    ["Kota Kinabalu, Sabah", 5.98, 116.07],
    ["Kuching, Sarawak", 1.55, 110.35],
    ["Singapore", 1.29, 103.85],
    ["London", 51.5, -0.12],
    ["Null Island", 0, 0],
  ])("rejects %s", (_, lat, lng) => {
    expect(inServiceArea({ lat, lng })).toBe(false);
  });

  it("rejects non-numbers", () => {
    expect(inServiceArea({ lat: NaN, lng: 101.7 })).toBe(false);
  });
});
