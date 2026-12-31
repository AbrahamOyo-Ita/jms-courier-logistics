import { LAND_DOTS } from "@/content/geo/land-dots";
import type { Point } from "./curve";

/** A point on the unit sphere. x points right, y up and z towards the viewer. */
export type Vec = readonly [x: number, y: number, z: number];

const RAD = Math.PI / 180;

/** Longitude and latitude on a globe whose 0°, 0° faces the viewer. */
export function toVec(lng: number, lat: number): Vec {
  const cos = Math.cos(lat * RAD);
  return [cos * Math.sin(lng * RAD), Math.sin(lat * RAD), cos * Math.cos(lng * RAD)];
}

/** Turns the globe so that (`lng`, `lat`) faces the viewer. */
export function turner(lng: number, lat: number): (v: Vec) => Vec {
  const [sinL, cosL] = [Math.sin(lng * RAD), Math.cos(lng * RAD)];
  const [sinP, cosP] = [Math.sin(lat * RAD), Math.cos(lat * RAD)];
  return ([x, y, z]) => {
    const x1 = x * cosL - z * sinL;
    const z1 = x * sinL + z * cosL;
    return [x1, y * cosP - z1 * sinP, y * sinP + z1 * cosP];
  };
}

/** The reverse of `toVec`. The vector may have any length. */
export function toLngLat([x, y, z]: Vec): [lng: number, lat: number] {
  return [Math.atan2(x, z) / RAD, Math.asin(y / (Math.hypot(x, y, z) || 1)) / RAD];
}

/**
 * Spreads points away from `middle` around the ball: twice as far for `by` = 2, in the same
 * direction. A country grown this way still lies on the ball. Whatever would pass the far
 * side stays there, out of sight.
 */
export function magnify(source: Float32Array, out: Float32Array, middle: Vec, by: number): void {
  if (by === 1) return out.set(source);
  const [mx, my, mz] = middle;
  for (let i = 0; i < source.length; i += 3) {
    const [x, y, z] = [source[i]!, source[i + 1]!, source[i + 2]!];
    const cos = Math.min(1, Math.max(-1, x * mx + y * my + z * mz));
    const sin = Math.sqrt(1 - cos * cos);
    const angle = Math.min(Math.acos(cos) * by, 2.9);
    // The point is cos·middle + sin·outwards; keep `outwards` and change the angle.
    const outwards = sin > 1e-6 ? Math.sin(angle) / sin : 0;
    const along = Math.cos(angle) - cos * outwards;
    out[i] = mx * along + x * outwards;
    out[i + 1] = my * along + y * outwards;
    out[i + 2] = mz * along + z * outwards;
  }
}

/** A point on the way from `a` to `b` (0 to 1), rising off the ball. Longer ways rise higher. */
export function arcPoint(a: Vec, b: Vec, t: number, height: number): Vec {
  const angle = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  const sin = Math.sin(angle);
  const [p, q] = sin > 1e-5 ? [Math.sin((1 - t) * angle) / sin, Math.sin(t * angle) / sin] : [1 - t, t];
  const r = 1 + 4 * t * (1 - t) * Math.min(height * (0.12 + angle * 0.75), 0.2);
  return [(a[0] * p + b[0] * q) * r, (a[1] * p + b[1] * q) * r, (a[2] * p + b[2] * q) * r];
}

/** Every dot of land. */
export function landDots(): Vec[] {
  const { step, top, bottom, bits } = LAND_DOTS;
  const bytes = atob(bits);
  const dots: Vec[] = [];
  let index = 0;
  for (let lat = top; lat >= bottom; lat -= step) {
    const count = Math.max(1, Math.round((360 * Math.cos(lat * RAD)) / step));
    for (let i = 0; i < count; i++, index++) {
      if ((bytes.charCodeAt(index >> 3) >> (index & 7)) & 1) dots.push(toVec(-180 + (360 * (i + 0.5)) / count, lat));
    }
  }
  return dots;
}

type Ring = readonly (readonly [lng: number, lat: number])[];

/**
 * Dots `step` degrees apart that fall inside each outline, in the same pattern as `landDots`.
 * Used for one country seen from close up, where the dots of the whole world are too coarse.
 * One list for each outline, in order. A dot belongs to the first outline that has it.
 */
export function dotsInside(outlines: readonly (readonly Ring[])[], step: number, box: Box): Vec[][] {
  const [west, south, east, north] = box;
  const found: Vec[][] = outlines.map(() => []);
  const near = outlines.map((rings) => rings.filter((r) => overlaps(r, box)));
  for (let row = Math.ceil(south / step); row * step <= north; row++) {
    const lat = row * step;
    const across = step / Math.cos(lat * RAD);
    const taken = new Set<number>();
    near.forEach((rings, k) => {
      const cuts: number[] = [];
      for (const ring of rings)
        for (let i = 0; i < ring.length; i++) {
          const [x1, y1] = ring[i]!;
          const [x2, y2] = ring[(i + 1) % ring.length]!;
          if (y1 > lat !== y2 > lat) cuts.push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
        }
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c += 2) {
        const to = Math.min(cuts[c + 1]!, east);
        for (let i = Math.ceil(Math.max(cuts[c]!, west) / across); i * across <= to; i++) {
          if (taken.has(i)) continue;
          taken.add(i);
          found[k]!.push(toVec(i * across, lat));
        }
      }
    });
  }
  return found;
}

/** West, south, east and north, in degrees. */
export type Box = readonly [west: number, south: number, east: number, north: number];

function overlaps(ring: Ring, [west, south, east, north]: Box): boolean {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of ring) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  return x0 <= east && x1 >= west && y0 <= north && y1 >= south;
}

/** Slow, fast, slow. */
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Country outlines come as steps in tenths of a degree (scripts/build-country-shapes.mjs). */
export function decodeRings(rings: string): [lng: number, lat: number][][] {
  return rings.split("|").map((ring) => {
    const steps = ring.split(" ").map(Number);
    const out: [number, number][] = [];
    let [x, y] = [0, 0];
    for (let i = 0; i < steps.length; i += 2) {
      x += steps[i]!;
      y += steps[i + 1]!;
      out.push([x / 10, y / 10]);
    }
    return out;
  });
}

/** Rings of an SVG path made only of M, l and z (src/content/geo/west-africa.ts), in its own units. */
export function pathRings(d: string): Point[][] {
  return d
    .split(/z/i)
    .filter((part) => part.trim())
    .map((part) => {
      const [start, rest = ""] = part.replace(/^\s*M/, "").split("l");
      let [x, y] = start!.trim().split(/[ ,]+/).map(Number) as [number, number];
      const out: Point[] = [[x, y]];
      const steps = rest.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
      for (let i = 0; i + 1 < steps.length; i += 2) out.push([(x += steps[i]!), (y += steps[i + 1]!)]);
      return out;
    });
}
