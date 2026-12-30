import { describe, expect, it } from "vitest";

import { COUNTRY_SHAPES } from "@/content/geo/countries";
import { NIGERIA_STATES, projectLngLat, unprojectXY } from "@/content/geo/west-africa";
import { alongCurve, bow } from "./curve";
import { decodeRings, dotsInside, landDots, pathRings, toVec, turner, type Vec } from "./globe";

const length = (v: Vec) => Math.hypot(...v);

describe("globe", () => {
  it("faces the place it is turned to", () => {
    const [x, y, z] = turner(3.4, 6.5)(toVec(3.4, 6.5));
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(0);
    expect(z).toBeCloseTo(1);
  });

  it("keeps east on the right and north at the top", () => {
    const turn = turner(8, 9);
    expect(turn(toVec(55, 25))[0]).toBeGreaterThan(0);
    expect(turn(toVec(0, 51))[1]).toBeGreaterThan(0);
    expect(turn(toVec(28, -26))[1]).toBeLessThan(0);
  });

  it("has land where there is land", () => {
    const dots = landDots();
    const near = (lng: number, lat: number) => {
      const p = toVec(lng, lat);
      return dots.some((d) => Math.hypot(d[0] - p[0], d[1] - p[1], d[2] - p[2]) < 0.025);
    };
    expect(dots.length).toBeGreaterThan(2500);
    expect(dots.every((d) => Math.abs(length(d) - 1) < 1e-9)).toBe(true);
    expect(near(7.5, 9)).toBe(true); // Nigeria
    expect(near(-1, 52.5)).toBe(true); // England
    expect(near(-30, 0)).toBe(false); // Mid-Atlantic
    expect(near(75, -20)).toBe(false); // Indian Ocean
  });

  it("bends a connection to the same side in both directions, up when it runs across", () => {
    const [a, b] = [
      [0, 0],
      [100, 0],
    ] as const;
    expect(bow(a, b)[1]).toBeLessThan(0);
    expect(bow(b, a)).toEqual(bow(a, b));
    const mid = alongCurve(a, bow(a, b), b, 0.5);
    expect(mid.x).toBeCloseTo(50);
    expect(mid.angle).toBeCloseTo(0);
    expect(alongCurve(a, bow(a, b), b, 1)).toMatchObject({ x: 100, y: 0 });
  });

  it("reads the outlines of countries and states", () => {
    const uae = decodeRings(COUNTRY_SHAPES.find(([iso]) => iso === "AE")![2])[0]!;
    expect(uae.every(([lng, lat]) => lng > 51 && lng < 57 && lat > 22 && lat < 27)).toBe(true);
    const lagos = NIGERIA_STATES.find((s) => s.iso === "NG-LA")!;
    const [x, y] = projectLngLat(3.4, 6.52);
    const xs = pathRings(lagos.d).flat();
    expect(xs.length).toBeGreaterThan(8);
    expect(Math.min(...xs.map((p) => p[0]))).toBeLessThan(x);
    expect(Math.max(...xs.map((p) => p[0]))).toBeGreaterThan(x);
    expect(Math.min(...xs.map((p) => p[1]))).toBeLessThan(y + 12);
    const [lng, lat] = unprojectXY(x, y);
    expect(lng).toBeCloseTo(3.4);
    expect(lat).toBeCloseTo(6.52);
  });

  it("fills outlines with dots, once each and only inside", () => {
    const square = (west: number, east: number) => [
      [
        [west, 5],
        [east, 5],
        [east, 9],
        [west, 9],
      ] as [number, number][],
    ];
    const [left, right, away] = dotsInside([square(3, 7), square(5, 9), square(40, 44)], 0.5, [0, 0, 20, 20]);
    expect(left!.length).toBeGreaterThan(50);
    // The outlines overlap from 5 to 7: those dots belong to the first.
    expect(right!.length).toBeLessThan(left!.length);
    expect(new Set([...left!, ...right!].map(String)).size).toBe(left!.length + right!.length);
    for (const [x, y, z] of left!) {
      const lng = (Math.atan2(x, z) * 180) / Math.PI;
      const lat = (Math.asin(y) * 180) / Math.PI;
      expect(lng > 2.99 && lng < 7.01 && lat > 4.99 && lat < 9.01).toBe(true);
    }
    expect(away).toEqual([]);
  });
});
