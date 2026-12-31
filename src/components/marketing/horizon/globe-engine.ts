import { COUNTRY_SHAPES } from "@/content/geo/countries";
import { CONTEXT_COUNTRIES, NIGERIA_STATES, unprojectXY } from "@/content/geo/west-africa";
import type { Point } from "@/lib/marketing/curve";
import {
  arcPoint,
  decodeRings,
  dotsInside,
  ease,
  landDots,
  magnify,
  pathRings,
  toLngLat,
  toVec,
  turner,
  type Box,
  type Vec,
} from "@/lib/marketing/globe";
import { nextStop, pairKey, WORLD, type LiveMapModel, type MapView } from "@/lib/network/live-map-view";

/**
 * Draws and runs the network globe. Loaded only when the globe comes near the screen
 * (network-globe.tsx), with the outlines it needs. It keeps its own clock, which stops
 * while the globe is off screen.
 *
 * It is always a ball, and its land is always dots. A country's tab does not zoom the camera
 * in, which would flatten it: the country itself grows around the ball (`magnify`), filled
 * with finer dots, so its states curve and turn with it. Connections rise off the surface
 * and the planes fly along them.
 */

/** The ball's radius, as a share of the canvas. The page draws the ball itself in CSS. */
export const RADIUS = 0.405;

/** Points of an outline or a set of places: where they are, and where they are on screen now. */
type Cloud = { source: Float32Array; grown: Float32Array; turned: Float32Array };
type Shape = { iso: string; rings: [start: number, end: number][] };
type Camera = { lng: number; lat: number; grow: number };
type Flight = { from: string; to: string; start: number };
type LabelBox = [x: number, y: number, w: number, h: number];

export type GlobeEngine = {
  show: (viewId: string) => void;
  destroy: () => void;
};

const SPEED = { calm: 1.35, normal: 1, lively: 0.72 } as const;
/** How far a country reaches from its middle once it has grown, in radians. */
const REACH = 1.06;
/** How high a lit country stands on the world, in radii. States stay flat on theirs. */
const LIFT = 0.055;
/** Degrees between the dots of a grown country and of its neighbours, as seen on the ball. */
const DOTS = { own: 2, around: 2.4 };
const ARC_STEPS = 26;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const smooth = (lo: number, hi: number, n: number) => {
  const t = clamp((n - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
const angleBetween = (a: Vec, b: Vec) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));

function cloudOf(points: readonly Vec[]): Cloud {
  const source = Float32Array.from(points.flat());
  return { source, grown: source.slice(), turned: new Float32Array(source.length) };
}

/** Long straight borders get points in between, so they bend with the ball. */
function bend(ring: [number, number][]): [number, number][] {
  return ring.flatMap(([x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length]!;
    const parts = Math.min(24, Math.ceil(Math.hypot(nx - x, ny - y) / 2.5)) || 1;
    return Array.from({ length: parts }, (_, k): [number, number] => [
      x + ((nx - x) * k) / parts,
      y + ((ny - y) * k) / parts,
    ]);
  });
}

function shapesOf(list: { iso: string; rings: [number, number][][] }[]) {
  const points: Vec[] = [];
  const shapes = list.map(({ iso, rings }): Shape => {
    const spans = rings.map((ring): [number, number] => {
      const start = points.length;
      for (const [lng, lat] of ring) points.push(toVec(lng, lat));
      return [start, points.length];
    });
    return { iso, rings: spans };
  });
  return { shapes, cloud: cloudOf(points), outlines: list };
}

/** Countries of the world, the finer outlines in place of the coarse ones; and Nigeria's states. */
function buildLand() {
  const fine = (s: { iso: string; d: string }) => ({
    iso: s.iso,
    rings: pathRings(s.d).map((ring) => ring.map(([x, y]) => unprojectXY(x, y) as [number, number])),
  });
  const near = new Map(CONTEXT_COUNTRIES.map((s) => [s.iso, fine(s)]));
  const countries = COUNTRY_SHAPES.map(
    ([iso, , rings]) => near.get(iso) ?? { iso: iso as string, rings: decodeRings(rings).map(bend) },
  );
  return { countries: shapesOf(countries), states: shapesOf(NIGERIA_STATES.map(fine)) };
}

/** Lines of longitude and latitude. They are what makes a turning ball read as one. */
function graticule(): { cloud: Cloud; lines: [number, number][] } {
  const points: Vec[] = [];
  const lines: [number, number][] = [];
  const line = (list: Vec[]) => {
    lines.push([points.length, points.length + list.length]);
    points.push(...list);
  };
  for (let lng = -180; lng < 180; lng += 20) line(Array.from({ length: 27 }, (_, i) => toVec(lng, -78 + i * 6)));
  for (let lat = -60; lat <= 60; lat += 20) line(Array.from({ length: 61 }, (_, i) => toVec(-180 + i * 6, lat)));
  return { cloud: cloudOf(points), lines };
}

export function createGlobe(
  canvas: HTMLCanvasElement,
  model: LiveMapModel,
  { reduced, first }: { reduced: boolean; first: string },
): GlobeEngine {
  const ctx = canvas.getContext("2d")!;
  const { countries, states } = buildLand();
  const grid = graticule();
  const land = cloudOf(landDots());
  // Drawing small pictures of a dot is far cheaper than filling circles.
  const sprite = (colour: string) => {
    const dot = document.createElement("canvas");
    dot.width = dot.height = 16;
    const pen = dot.getContext("2d")!;
    pen.fillStyle = colour;
    pen.arc(8, 8, 7.5, 0, 7);
    pen.fill();
    return dot;
  };
  const [pale, bright, golden] = [sprite("#a8c0ff"), sprite("#bccdff"), sprite("#ffc21a")];
  const family = getComputedStyle(canvas).fontFamily;
  const pace = SPEED[model.speed];

  let view = model.views[0]!;
  let ids: string[] = [];
  let places = cloudOf([]);
  let served = new Set<string>();
  /** The dots of the grown country, one run for each of its shapes, then its neighbours'. */
  let close: { cloud: Cloud; runs: Map<string, [start: number, end: number]>; around: number; grow: number } | null =
    null;
  /** The point the country grows from, and how much. The world itself does not grow. */
  let middle: Vec = toVec(8, 9.5);
  let rest: Camera = { lng: 0, lat: 0, grow: 1 };
  let camera: Camera | null = null;
  let grownBy = 0;
  let at = "";
  let trail: string[] = [];
  let flight: Flight | null = null;
  let nextAt = 0;
  let hovered: string | null = null;
  /** How far each place is lit and raised, 0 to 1. */
  const glow = new Map<string, number>();
  const labelSide = new Map<string, number>();
  const screen = new Map<string, Point>();

  const drag = { on: false, moved: 0, x: 0, y: 0, lng: 0, lat: 0, vx: 0, until: 0 };
  /** Leans a little towards the pointer, which gives the ball depth. */
  const look = { x: 0, y: 0, toX: 0, toY: 0 };
  let raf = 0;
  let last = 0;
  let clock = 0;
  let cost = 4;
  let onScreen = false;
  /** The entrance waits until a good part of the ball is in view, or nobody would see it. */
  let entered = reduced;
  let shade: { size: number; body: CanvasGradient; rim: CanvasGradient } | null = null;

  const linkOf = (a: string, b: string) => view.links.find((l) => l.id === pairKey(a, b));
  const inCountry = () => view.id !== WORLD;
  const vecOf = (id: string): Vec | null => {
    const i = ids.indexOf(id) * 3;
    return i < 0 ? null : [places.grown[i]!, places.grown[i + 1]!, places.grown[i + 2]!];
  };

  const growAll = (by: number) => {
    if (by === grownBy) return;
    grownBy = by;
    for (const c of [land, countries.cloud, states.cloud, places, close?.cloud])
      if (c) magnify(c.source, c.grown, middle, by);
  };

  /* --------------------------------- drawing --------------------------------- */

  const draw = (dt: number) => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const size = canvas.clientWidth;
    if (!size) return;
    const px = Math.round(size * ratio);
    if (canvas.width !== px) canvas.width = canvas.height = px;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const c = size / 2;
    const R = size * RADIUS;

    // The ball turns towards wherever the plane is going, or rests on the place it reached.
    const target = { ...rest };
    const focusOn = flight ? [flight.from, flight.to] : [at];
    const spots = focusOn.map(vecOf).filter((v) => v !== null);
    if (spots.length) {
      const [lng, lat] = toLngLat([
        spots.reduce((s, v) => s + v[0], 0),
        spots.reduce((s, v) => s + v[1], 0),
        spots.reduce((s, v) => s + v[2], 0),
      ]);
      const lean = inCountry() ? 0.4 : 0.72;
      target.lng += (((lng - rest.lng + 540) % 360) - 180) * lean;
      target.lat += (lat - rest.lat) * lean * 0.8;
    }
    if (!reduced) target.lng += Math.sin(clock / 4200) * (inCountry() ? 3.5 : 6);
    if (!camera || reduced) camera = reduced ? { ...target } : { lng: target.lng - 70, lat: target.lat + 10, grow: 1 };
    const k = 1 - Math.exp(-dt / 520);
    camera.lng += (target.lng - camera.lng) * k;
    camera.lat += (target.lat - camera.lat) * k;
    camera.grow *= (target.grow / camera.grow) ** (1 - Math.exp(-dt / 420));
    if (Math.abs(camera.grow / target.grow - 1) < 0.002) camera.grow = target.grow;
    if (!drag.on) {
      drag.lng += drag.vx;
      drag.vx *= 0.95;
      if (clock > drag.until) {
        drag.lng *= 1 - k * 0.5;
        drag.lat *= 1 - k * 0.5;
      }
    }
    look.x += (look.toX - look.x) * k;
    look.y += (look.toY - look.y) * k;
    growAll(camera.grow);

    const turn = turner(camera.lng - drag.lng + look.x, clamp(camera.lat - drag.lat + look.y, -80, 80));
    const [ax, ay, az] = turn([1, 0, 0]);
    const [bx, by, bz] = turn([0, 1, 0]);
    const [cx, cy, cz] = turn([0, 0, 1]);
    const project = ({ grown, turned }: Cloud) => {
      for (let i = 0; i < grown.length; i += 3) {
        const [x, y, z] = [grown[i]!, grown[i + 1]!, grown[i + 2]!];
        turned[i] = x * ax + y * bx + z * cx;
        turned[i + 1] = x * ay + y * by + z * cy;
        turned[i + 2] = x * az + y * bz + z * cz;
      }
    };
    /** 0: the whole world. 1: one country, grown. */
    const near = smooth(1.15, 2.6, camera.grow);
    /** How far the fine dots have taken over: only once the land they cover reaches round the back. */
    const fine = close ? smooth(0.5, 0.9, (camera.grow - 1) / (close.grow - 1)) : 0;
    project(places);
    project(grid.cloud);
    if (fine < 1) project(land);
    project(countries.cloud);
    if (view.id === "NG" || near > 0) project(states.cloud);
    if (close && fine > 0) project(close.cloud);

    /* The sea and its lines. */
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, R, 0, 7);
    ctx.clip();
    ctx.beginPath();
    for (const [start, end] of grid.lines) {
      let drawing = false;
      for (let i = start * 3; i < end * 3; i += 3) {
        const t = grid.cloud.turned;
        if (t[i + 2]! <= 0) {
          drawing = false;
          continue;
        }
        const [x, y] = [c + t[i]! * R, c - t[i + 1]! * R];
        if (drawing) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        drawing = true;
      }
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgb(150 180 255 / 0.13)";
    ctx.stroke();

    /* Land. The dots shrink and fade towards the edge, which makes the ball round. */
    const stipple = (t: Float32Array, start: number, end: number, dot: HTMLCanvasElement, size: number, by: number) => {
      for (let i = start * 3; i < end * 3; i += 3) {
        const z = t[i + 2]!;
        if (z <= 0.02) continue;
        const s = R * size * (0.75 + z * 0.75);
        ctx.globalAlpha = (0.16 + z * 0.68) * by;
        ctx.drawImage(dot, c + t[i]! * R - s / 2, c - t[i + 1]! * R - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    };
    if (fine < 1) stipple(land.turned, 0, land.turned.length / 3, pale, 0.0108, 1 - fine);
    if (close && fine > 0) {
      const { turned } = close.cloud;
      stipple(turned, close.around, turned.length / 3, pale, 0.0088, fine * 0.42);
      stipple(turned, 0, close.around, bright, 0.0108, fine);
    }

    /** Adds an outline to the path, `up` radii above the sea. False when it is round the back. */
    const trace = ({ rings }: Shape, { turned: t }: Cloud, up = 0, dy = 0): boolean => {
      if (
        !rings.some(([s, e]) => {
          for (let i = s * 3; i < e * 3; i += 3) if (t[i + 2]! > 0.03) return true;
          return false;
        })
      )
        return false;
      const r = R * (1 + up);
      for (const [start, end] of rings) {
        for (let i = start * 3; i < end * 3; i += 3) {
          let [x, y] = [t[i]!, t[i + 1]!];
          // Points past the edge slide along it, so a shape never folds back over the ball.
          if (t[i + 2]! < 0) {
            const d = Math.hypot(x, y) || 1;
            [x, y] = [x / d, y / d];
          }
          if (i === start * 3) ctx.moveTo(c + x * r, c - y * r + dy);
          else ctx.lineTo(c + x * r, c - y * r + dy);
        }
        ctx.closePath();
      }
      return true;
    };

    if (near < 1) {
      ctx.globalAlpha = (1 - near) * 0.8;
      ctx.beginPath();
      for (const shape of countries.shapes) if (served.has(shape.iso)) trace(shape, countries.cloud);
      ctx.fillStyle = "#2e63e6";
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    /* The grown country's edge, and a hairline between its states. */
    if (near > 0 && inCountry()) {
      const outline = countries.shapes.filter((s) => s.iso === view.id);
      ctx.lineJoin = "round";
      if (view.id === "NG") {
        ctx.beginPath();
        for (const shape of states.shapes) trace(shape, states.cloud);
        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgb(150 180 255 / ${0.3 * near})`;
        ctx.stroke();
      }
      ctx.beginPath();
      for (const shape of outline) trace(shape, countries.cloud);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = `rgb(190 208 255 / ${0.75 * near})`;
      ctx.stroke();
    }

    /* Light falls from the upper left; the far side of the ball is in shadow. */
    if (shade?.size !== size) {
      const body = ctx.createRadialGradient(c - R * 0.42, c - R * 0.48, R * 0.08, c - R * 0.12, c - R * 0.14, R * 1.2);
      body.addColorStop(0, "rgb(190 212 255 / 0.2)");
      body.addColorStop(0.3, "rgb(120 160 255 / 0.05)");
      body.addColorStop(0.58, "rgb(4 10 32 / 0.1)");
      body.addColorStop(1, "rgb(4 10 32 / 0.78)");
      const rim = ctx.createLinearGradient(c - R, c - R, c + R * 0.5, c + R * 0.6);
      rim.addColorStop(0, "rgb(190 212 255 / 0.85)");
      rim.addColorStop(0.55, "rgb(110 150 255 / 0.25)");
      rim.addColorStop(1, "rgb(110 150 255 / 0)");
      shade = { size, body, rim };
    }
    ctx.beginPath();
    ctx.arc(c, c, R + 0.5, 0, 7);
    ctx.fillStyle = shade.body;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = shade.rim;
    ctx.stroke();

    /* Places light up: gold where the plane is. A country also stands up from the world. */
    const raised = 1 - near;
    const rise = (id: string) => (glow.get(id) ?? 0) * LIFT * raised;
    /** Raised things also move up the screen, as if seen from a little below. */
    const climb = (id: string) => (glow.get(id) ?? 0) * R * 0.045 * raised;
    for (const p of view.places) {
      const lit = glow.get(p.id) ?? 0;
      if (lit < 0.01 || !p.shape) continue;
      const own = states.shapes.find((s) => s.iso === p.shape);
      const [shape, cloud] = own
        ? [own, states.cloud]
        : [countries.shapes.find((s) => s.iso === p.shape), countries.cloud];
      if (!shape) continue;
      const gold = p.id === at && !flight;
      const colour =
        gold || p.id !== hovered
          ? ["#8a5a00", "#b97b00", "#ffc21a", "#fff4d1"]
          : ["#1c3f9e", "#2450c4", "#7ea6ff", "#ffffff"];
      if (raised < 0.5) {
        // Flat on the ball: a tint, a sharp edge and the state's own dots in its colour.
        ctx.beginPath();
        if (!trace(shape, cloud)) continue;
        ctx.globalAlpha = lit * 0.3;
        ctx.fillStyle = colour[2]!;
        ctx.fill();
        ctx.globalAlpha = lit;
        ctx.lineWidth = 2;
        ctx.strokeStyle = colour[2]!;
        ctx.stroke();
        const run = gold || p.id !== hovered ? close?.runs.get(shape.iso) : undefined;
        if (close && run) stipple(close.cloud.turned, run[0], run[1], golden, 0.0135, lit * 1.2);
        continue;
      }
      ctx.globalAlpha = smooth(0, 0.22, lit);
      const lifted = climb(p.id);
      for (let i = 0; i <= 6; i++) {
        ctx.beginPath();
        if (!trace(shape, cloud, (rise(p.id) * i) / 6, (-lifted * i) / 6)) break;
        ctx.fillStyle = i < 6 ? colour[i < 3 ? 0 : 1]! : colour[2]!;
        ctx.fill();
        if (i === 6) {
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = colour[3]!;
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;

    /* Where the places are on screen. */
    const seen = new Map<string, number>();
    screen.clear();
    ids.forEach((id, i) => {
      const [x, y, z] = [places.turned[i * 3]!, places.turned[i * 3 + 1]!, places.turned[i * 3 + 2]!];
      const r = R * (1 + rise(id));
      screen.set(id, [c + x * r, c - y * r - climb(id)]);
      seen.set(id, smooth(0.02, 0.22, z));
    });

    /* Connections rise off the surface. The ones from the current place are the bright ones. */
    const tilt = () => (inCountry() ? 0.95 : 0.6);
    type Spot = { x: number; y: number; hidden: boolean };
    const spotOn = (from: string, to: string, t: number, height = 1): Spot => {
      const [px, py, pz] = turn(arcPoint(vecOf(from)!, vecOf(to)!, t, height * (inCountry() ? 0.3 : 0.38)));
      // Height also shows as distance up the screen, or a path seen from above would look flat.
      const high = (Math.hypot(px, py, pz) - 1) * R * tilt();
      const lifted = climb(from) * (1 - t) + climb(to) * t + high;
      return { x: c + px * R, y: c - py * R - lifted, hidden: pz < 0 && px * px + py * py < 1 };
    };
    const arc = (from: string, to: string, until = 1, height = 1) => {
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i <= ARC_STEPS; i++) {
        const p = spotOn(from, to, (until * i) / ARC_STEPS, height);
        if (p.hidden) drawing = false;
        else if (drawing) ctx.lineTo(p.x, p.y);
        else {
          ctx.moveTo(p.x, p.y);
          drawing = true;
        }
      }
    };
    const focus = hovered ?? (flight ? null : at);
    ctx.lineCap = "round";
    for (const l of view.links) {
      if (!seen.get(l.from) && !seen.get(l.to)) continue;
      const live = focus !== null && (l.from === focus || l.to === focus);
      // From close up, only the bookable connections and the ones that matter now.
      if (inCountry() && !live && !l.services.length) continue;
      arc(l.from, l.to);
      // Every state reaches every other, so only the bookable ones are drawn at full strength.
      const quiet = inCountry() && live && !l.services.length;
      ctx.globalAlpha = quiet ? 0.4 : live ? 0.95 : inCountry() ? 0.22 : 0.6;
      ctx.lineWidth = live && !quiet ? 2 : 1.3;
      ctx.strokeStyle = l.open ? "#ffc21a" : "#ffffff";
      ctx.setLineDash(l.open ? [] : [2, 7]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    /* The flight: its shadow on the ground, a gold trail, and the plane itself. */
    let plane: { matrix: [number, number, number, number]; x: number; y: number; size: number } | null = null;
    if (flight && vecOf(flight.from) && vecOf(flight.to)) {
      const { from, to } = flight;
      const t = ease(clamp((clock - flight.start) / duration(), 0, 1));
      arc(from, to, t, 0);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgb(3 9 28 / 0.35)";
      ctx.stroke();
      arc(from, to, t);
      ctx.lineWidth = 9;
      ctx.strokeStyle = "rgb(255 194 26 / 0.22)";
      ctx.stroke();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "#ffc21a";
      ctx.stroke();
      const here = spotOn(from, to, t);
      if (!here.hidden) {
        // The plane lies in the air above the ball, so it tilts away as it nears the edge.
        const h = inCountry() ? 0.3 : 0.38;
        const [a, b] = [vecOf(from)!, vecOf(to)!];
        const near = (t: number): Vec => {
          const [x, y, z] = turn(arcPoint(a, b, clamp(t, 0, 1), h));
          return [x, y + (Math.hypot(x, y, z) - 1) * tilt(), z];
        };
        const [p0, p1] = [near(t - 0.01), near(t + 0.01)];
        const f = unit([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]);
        const up = unit(p0);
        const right = unit([f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]]);
        plane = {
          matrix: [f[0], -f[1], right[0], -right[1]],
          x: here.x,
          y: here.y,
          size: clamp(R * 0.085, 17, 30) * (0.75 + Math.sin(Math.PI * t) * 0.5),
        };
      }
    }

    for (const p of view.places) {
      const alpha = seen.get(p.id) ?? 0;
      if (!alpha) continue;
      const [x, y] = screen.get(p.id)!;
      const lit = glow.get(p.id) ?? 0;
      ctx.globalAlpha = alpha;
      if (p.id === at && !reduced && !flight) {
        const ping = (clock % 1800) / 1800;
        ctx.beginPath();
        ctx.ellipse(x, y, 6 + ping * 22, (6 + ping * 22) * 0.62, 0, 0, 7);
        ctx.strokeStyle = `rgb(255 244 209 / ${(1 - ping) * 0.8})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      const small = inCountry() && !p.bookable && !lit;
      ctx.beginPath();
      ctx.arc(x, y, (p.id === hovered ? 6 : small ? 2.6 : 4.2) + lit * 1.5, 0, 7);
      ctx.fillStyle = p.open ? "#ffffff" : "#c3cfea";
      ctx.fill();
      ctx.lineWidth = small ? 1.4 : 2.4;
      ctx.strokeStyle = "#0a1a3f";
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    names(size, seen);

    if (plane) {
      const s = plane.size / 24;
      const [fx, fy, rx, ry] = plane.matrix;
      ctx.save();
      ctx.transform(fx * s, fy * s, rx * s, ry * s, plane.x, plane.y);
      ctx.shadowColor = "rgb(3 9 28 / 0.6)";
      ctx.shadowBlur = 10 * ratio;
      ctx.shadowOffsetY = 9 * ratio;
      ctx.fillStyle = "#ffffff";
      ctx.fill(PLANE);
      ctx.restore();
    }
  };

  /** Names sit beside their place, on whichever side is free. The ones that matter go first. */
  const names = (size: number, seen: Map<string, number>) => {
    const small = size < 480;
    const taken: LabelBox[] = [...screen.values()].map(([x, y]) => [x - 4, y - 4, 8, 8]);
    const hits = (b: LabelBox) =>
      taken.some((t) => b[0] < t[0] + t[2] && t[0] < b[0] + b[2] && b[1] < t[1] + t[3] && t[1] < b[1] + b[3]);
    const weight = (id: string, bookable: boolean) =>
      Number(id === at || id === hovered || id === flight?.to) * 2 + Number(bookable);
    const order = [...view.places].sort((a, b) => weight(b.id, b.bookable) - weight(a.id, a.bookable));
    for (const p of order) {
      const alpha = seen.get(p.id) ?? 0;
      if (alpha < 0.4) continue;
      const strong = p.id === at || p.id === hovered || p.id === flight?.to;
      if (small && inCountry() && !strong && !p.bookable) continue;
      const [x, y] = screen.get(p.id)!;
      const font = (small ? 12 : 13.5) - (inCountry() && !p.bookable ? 1.5 : 0);
      ctx.font = `${strong ? 800 : 600} ${strong ? font + 3 : font}px ${family}`;
      const w = ctx.measureText(p.name).width;
      const h = font + 3;
      const sides: LabelBox[] = [
        [x + 9, y - h / 2, w, h],
        [x - 9 - w, y - h / 2, w, h],
        [x - w / 2, y - 9 - h, w, h],
        [x - w / 2, y + 9, w, h],
      ];
      const fits = (b: LabelBox) => b[0] > 2 && b[0] + b[2] < size - 2 && !hits(b);
      const before = labelSide.get(p.id);
      const side = before !== undefined && fits(sides[before]!) ? before : sides.findIndex(fits);
      if (side < 0) {
        labelSide.delete(p.id);
        if (!strong) continue;
      } else labelSide.set(p.id, side);
      const box = sides[Math.max(0, side)]!;
      taken.push(box);
      ctx.globalAlpha = alpha * (strong || p.bookable || !inCountry() ? 1 : 0.85);
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#0a1a3f";
      ctx.strokeText(p.name, box[0], box[1] + h / 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(p.name, box[0], box[1] + h / 2);
    }
    ctx.globalAlpha = 1;
  };

  /* --------------------------------- running --------------------------------- */

  const duration = () => {
    if (!flight || reduced) return 1;
    // Longer hops take longer, but never drag.
    return pace * (1350 + angleBetween(vecOf(flight.from)!, vecOf(flight.to)!) * 1050);
  };

  const arrive = (id: string, wait: number) => {
    flight = null;
    at = id;
    trail = [...trail.slice(-80), id];
    nextAt = clock + wait * pace;
  };

  const depart = (from: string, to: string) => {
    if (from !== at) at = from;
    flight = { from, to, start: clock };
  };

  let byHand = false;
  const step = (now: number) => {
    const dt = entered ? Math.min(64, now - last) : 0;
    last = now;
    clock += dt;
    if (flight && clock - flight.start >= duration()) {
      arrive(flight.to, byHand ? 5200 : 1500);
      byHand = false;
    }
    if (!flight && model.autoplay && !reduced && !drag.on && !hovered && clock > nextAt) {
      const next = nextStop(view, at, trail);
      if (next) depart(at, next);
      else nextAt = Infinity;
    }
    for (const p of view.places) {
      const goal = !flight && p.id === at ? 1 : p.id === hovered ? 0.5 : 0;
      const now = glow.get(p.id) ?? 0;
      glow.set(p.id, reduced ? goal : now + (goal - now) * (1 - Math.exp(-dt / (goal ? 170 : 260))));
    }
    draw(dt);
  };

  let skipped = false;
  const loop = (now: number) => {
    raf = onScreen ? requestAnimationFrame(loop) : 0;
    // A device that needs long for one drawing gets every other frame.
    if (cost > 9 && !skipped) {
      skipped = true;
      return;
    }
    skipped = false;
    const before = performance.now();
    step(now);
    cost += (performance.now() - before - cost) * 0.08;
    // Nothing moves by itself with reduced motion: draw once and stop.
    if (reduced && !drag.on && !flight) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  const wake = () => {
    if (raf || !onScreen) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  /* ----------------------------------- input ----------------------------------- */

  const nearest = (e: PointerEvent, reach: number) => {
    const box = canvas.getBoundingClientRect();
    const [mx, my] = [e.clientX - box.left, e.clientY - box.top];
    let best: string | null = null;
    let distance = reach;
    ids.forEach((id, i) => {
      const [x, y] = screen.get(id) ?? [-1e4, -1e4];
      const d = Math.hypot(x - mx, y - my);
      if (d < distance && places.turned[i * 3 + 2]! > 0) [best, distance] = [id, d];
    });
    return best;
  };
  const setHover = (id: string | null) => {
    if (id === hovered) return;
    hovered = id;
    canvas.style.cursor = id ? "pointer" : "";
    wake();
  };

  const down = (e: PointerEvent) => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    Object.assign(drag, { on: true, moved: 0, x: e.clientX, y: e.clientY, vx: 0 });
    wake();
  };
  const move = (e: PointerEvent) => {
    if (!drag.on) {
      if (e.pointerType !== "mouse") return;
      const box = canvas.getBoundingClientRect();
      look.toX = ((e.clientX - box.left) / box.width - 0.5) * 12;
      look.toY = -((e.clientY - box.top) / box.height - 0.5) * 9;
      setHover(nearest(e, inCountry() ? 30 : 24));
      return;
    }
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    drag.moved += Math.hypot(dx, dy);
    const perPixel = 57.3 / (canvas.clientWidth * RADIUS);
    drag.vx = dx * perPixel;
    drag.lng += drag.vx;
    drag.lat = clamp(drag.lat - dy * perPixel, -50, 50);
    // A grown country may turn to the edge of the ball, not out of sight behind it.
    if (inCountry()) drag.lng = clamp(drag.lng, -75, 75);
    Object.assign(drag, { x: e.clientX, y: e.clientY });
  };
  const up = (e: PointerEvent) => {
    if (!drag.on) return;
    drag.on = false;
    drag.until = clock + 3500;
    if (drag.moved < 7) {
      drag.vx = 0;
      const id = nearest(e, 32);
      if (id) go(id);
    }
  };
  const cancel = () => {
    drag.on = false;
    drag.until = clock + 1200;
  };
  const leave = () => {
    look.toX = look.toY = 0;
    setHover(null);
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("pointerleave", leave);

  // A sliver at the edge of the screen does not count.
  const seenBy = new IntersectionObserver(
    ([entry]) => {
      onScreen = Boolean(entry?.isIntersecting);
      entered ||= (entry?.intersectionRatio ?? 0) >= 0.35;
      wake();
    },
    { rootMargin: "-6% 0px", threshold: [0, 0.35] },
  );
  seenBy.observe(canvas);
  const resized = new ResizeObserver(wake);
  resized.observe(canvas);

  /** The middle of a country and how much it has to grow to fill the ball. */
  const growthOf = (v: MapView): { middle: Vec; grow: number } => {
    const outline = countries.shapes.find((s) => s.iso === v.id);
    const points = outline
      ? outline.rings.flatMap(([s, e]) =>
          Array.from({ length: e - s }, (_, i) => [...countries.cloud.source.subarray((s + i) * 3, (s + i) * 3 + 3)]),
        )
      : v.places.map((p) => [...toVec(p.lng, p.lat)]);
    const range = (axis: number) => {
      const values = points.map((p) => toLngLat(p as unknown as Vec)[axis]!);
      return (Math.min(...values) + Math.max(...values)) / 2;
    };
    const mid = toVec(range(0), range(1));
    const reach = Math.max(0.02, ...points.map((p) => angleBetween(mid, p as unknown as Vec)));
    return { middle: mid, grow: REACH / reach };
  };

  /** The dots of a country and the land around it, as fine as its size on the ball asks for. */
  const closeUp = (v: MapView, grow: number, [lng, lat]: readonly [number, number]): typeof close => {
    // Far enough round the back that turning the ball never shows where the dots stop.
    const reach = 165 / grow;
    const across = reach / Math.cos((lat * Math.PI) / 180);
    const box: Box = [lng - across, lat - reach, lng + across, lat + reach];
    const mine = v.id === "NG" ? states.outlines : countries.outlines.filter((s) => s.iso === v.id);
    const others = countries.outlines.filter((s) => s.iso !== v.id);
    const own = dotsInside(
      mine.map((s) => s.rings),
      DOTS.own / grow,
      box,
    );
    const around = dotsInside([others.flatMap((s) => s.rings)], DOTS.around / grow, box);
    const runs = new Map<string, [number, number]>();
    let count = 0;
    own.forEach((dots, i) => runs.set(mine[i]!.iso, [count, (count += dots.length)]));
    return { cloud: cloudOf([...own.flat(), ...around.flat()]), runs, around: count, grow };
  };

  /** Fly to a place someone picked. The tour waits a little longer afterwards. */
  const go = (id: string) => {
    if (!ids.includes(id) || (id === at && !flight)) return;
    // Fly along a connection: from here if there is one, or else from its nearest neighbour.
    // Across Nigeria every state is served from every other, so there it is always from here.
    const from =
      inCountry() || linkOf(at, id)
        ? at
        : (view.links.map((l) => (l.from === id ? l.to : l.to === id ? l.from : null)).find(Boolean) ?? at);
    byHand = true;
    hovered = null;
    depart(from, id);
    wake();
  };

  const engine: GlobeEngine = {
    show(viewId) {
      view = model.views.find((v) => v.id === viewId) ?? view;
      ids = view.places.map((p) => p.id);
      places = cloudOf(view.places.map((p) => toVec(p.lng, p.lat)));
      served = new Set(view.places.flatMap((p) => (p.open && p.shape ? [p.shape] : [])));
      if (inCountry()) {
        const next = growthOf(view);
        // From one country straight to another: start from the new one's natural size.
        if (camera && angleBetween(middle, next.middle) > 0.02) camera.grow = 1;
        middle = next.middle;
        const [lng, lat] = toLngLat(middle);
        rest = { lng, lat: lat - 7, grow: next.grow };
        close = closeUp(view, next.grow, [lng, lat]);
      } else rest = { lng: 8, lat: 14, grow: 1 };
      grownBy = 0;
      growAll(camera?.grow ?? 1);
      Object.assign(drag, { lng: 0, lat: 0, vx: 0 });
      hovered = null;
      labelSide.clear();
      glow.clear();
      trail = [];
      const home = !inCountry() && ids.includes("NG") ? "NG" : ids[0]!;
      arrive(home, 1700);
      wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      seenBy.disconnect();
      resized.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("pointerleave", leave);
    },
  };
  engine.show(first);
  return engine;
}

function unit([x, y, z]: Vec): Vec {
  const d = Math.hypot(x, y, z) || 1;
  return [x / d, y / d, z / d];
}

/** An aeroplane seen from above, pointing right, about 24 across. */
const PLANE = new Path2D(
  "M13 0c0 1-1.6 1.7-3.6 1.7H4.2L-1.6 11h-2.7l2.6-9.3h-5L-9.2 5h-2.1l1.4-5-1.4-5h2.1l2.5 3.3h5L-4.3-11h2.7l5.8 9.3h5.2C11.4-1.7 13-1 13 0z",
);
