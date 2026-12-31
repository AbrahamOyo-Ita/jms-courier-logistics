export type Point = readonly [x: number, y: number];

/**
 * The point that bends a connection from `a` to `b` into a curve on screen. It always bows
 * to the same side for the same pair, up when the line runs across.
 */
export function bow(a: Point, b: Point, amount = 0.24): Point {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const side = dx > 0 || (dx === 0 && dy > 0) ? 1 : -1;
  return [(a[0] + b[0]) / 2 + dy * amount * side, (a[1] + b[1]) / 2 - dx * amount * side];
}

/** A point on that curve (0 is `a`, 1 is `b`) and the direction of travel there, in radians. */
export function alongCurve(a: Point, c: Point, b: Point, t: number): { x: number; y: number; angle: number } {
  const u = 1 - t;
  return {
    x: u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
    y: u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
    angle: Math.atan2(u * (c[1] - a[1]) + t * (b[1] - c[1]), u * (c[0] - a[0]) + t * (b[0] - c[0])),
  };
}
