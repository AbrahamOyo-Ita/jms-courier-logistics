import * as React from "react";

import type { ServiceIconName } from "@/content/services/types";

/**
 * Small drawings of the things people send, built from boxes seen from one corner (isometric).
 * x runs down to the right, y down to the left, z up. Draw what is further away first.
 * They are plain SVG from the server, so they cost no script and stay sharp at any size.
 */
type Shade = { top: string; left: string; right: string };
type Vec = readonly [number, number, number];

export const PAINT = {
  gold: { top: "#ffd45c", left: "#f2a900", right: "#c98a00" },
  blue: { top: "#6d95f5", left: "#2e63e6", right: "#1b3fa0" },
  deep: { top: "#2450c4", left: "#142f7a", right: "#0a1a3f" },
  white: { top: "#ffffff", left: "#e8ecf3", right: "#c6d0e4" },
} as const satisfies Record<string, Shade>;
type Paint = keyof typeof PAINT;

const X = 0.866;
const p = (x: number, y: number, z: number) => `${((x - y) * X).toFixed(1)},${((x + y) / 2 - z).toFixed(1)}`;

export function Box({ at: [x, y, z], size: [w, d, h], c }: { at: Vec; size: Vec; c: Paint }) {
  const s = PAINT[c];
  return (
    <>
      <polygon
        points={[p(x, y, z + h), p(x + w, y, z + h), p(x + w, y + d, z + h), p(x, y + d, z + h)].join(" ")}
        fill={s.top}
      />
      <polygon
        points={[p(x, y + d, z), p(x + w, y + d, z), p(x + w, y + d, z + h), p(x, y + d, z + h)].join(" ")}
        fill={s.left}
      />
      <polygon
        points={[p(x + w, y, z), p(x + w, y + d, z), p(x + w, y + d, z + h), p(x + w, y, z + h)].join(" ")}
        fill={s.right}
      />
    </>
  );
}

/** A flat shape on one side of a box: `rect` is [across, up, across, up] from that side's lower left. */
export function On({
  side,
  at: [x, y, z],
  size: [w, d, h],
  rect: [a, b, c, e],
  fill,
  opacity,
}: {
  side: "top" | "left" | "right";
  at: Vec;
  size: Vec;
  rect: readonly [number, number, number, number];
  fill: string;
  opacity?: number;
}) {
  const q =
    side === "top"
      ? (u: number, v: number) => p(x + u, y + d - v, z + h)
      : side === "left"
        ? (u: number, v: number) => p(x + u, y + d, z + v)
        : (u: number, v: number) => p(x + w, y + d - u, z + v);
  return <polygon points={[q(a, b), q(c, b), q(c, e), q(a, e)].join(" ")} fill={fill} opacity={opacity} />;
}

/** A sealed carton: tape over the top and down the side, and a label. */
export function Carton({
  at,
  size,
  c,
  tape,
  label = true,
}: {
  at: Vec;
  size: Vec;
  c: Paint;
  tape: string;
  label?: boolean;
}) {
  const [w, d, h] = size;
  const t = Math.min(w, d) * 0.09;
  return (
    <>
      <Box at={at} size={size} c={c} />
      <On side="top" at={at} size={size} rect={[0, d / 2 - t, w, d / 2 + t]} fill={tape} opacity={0.9} />
      <On side="right" at={at} size={size} rect={[d / 2 - t, h * 0.62, d / 2 + t, h]} fill={tape} opacity={0.75} />
      {label ? (
        <>
          <On side="left" at={at} size={size} rect={[w * 0.1, h * 0.16, w * 0.52, h * 0.6]} fill="#ffffff" />
          <On side="left" at={at} size={size} rect={[w * 0.15, h * 0.44, w * 0.4, h * 0.51]} fill="#0a1a3f" />
          <On side="left" at={at} size={size} rect={[w * 0.15, h * 0.32, w * 0.47, h * 0.36]} fill="#94a0b8" />
          <On side="left" at={at} size={size} rect={[w * 0.15, h * 0.23, w * 0.36, h * 0.27]} fill="#94a0b8" />
        </>
      ) : null}
    </>
  );
}

const Pallet = ({ w, d }: { w: number; d: number }) => (
  <>
    {[-d / 2, -5, d / 2 - 10].map((y) => (
      <Box key={y} at={[-w / 2, y, 0]} size={[w, 10, 7]} c="deep" />
    ))}
    <Box at={[-w / 2, -d / 2, 7]} size={[w, d, 4]} c="white" />
  </>
);

/** `a` leads and `b` accents, so an object can stand on any colour. */
type Draw = (a: Paint, b: Paint) => React.ReactNode;

const OBJECTS: Partial<Record<ServiceIconName, Draw>> = {
  "file-text": (a, b) => (
    <>
      <Box at={[-34, -52, 0]} size={[84, 62, 5]} c="white" />
      {[12, 22, 32, 42].map((v) => (
        <On
          key={v}
          side="top"
          at={[-34, -52, 0]}
          size={[84, 62, 5]}
          rect={[10, v, v === 12 ? 44 : 74, v + 3]}
          fill="#94a0b8"
        />
      ))}
      <Box at={[-56, -28, 9]} size={[100, 68, 6]} c={a} />
      <polygon points={[p(-56, -28, 15), p(44, -28, 15), p(-6, 14, 15)].join(" ")} fill={PAINT[a].left} />
      <ellipse cx={(-6 - 12) * X} cy={(-6 + 12) / 2 - 15} rx="11" ry="6.4" fill={PAINT[b].left} />
      <ellipse cx={(-6 - 12) * X} cy={(-6 + 12) / 2 - 17} rx="11" ry="6.4" fill={PAINT[b].top} />
    </>
  ),
  briefcase: (a, b) => (
    <>
      <Box at={[-46, -14, 0]} size={[92, 32, 62]} c={a} />
      <On side="left" at={[-46, -14, 0]} size={[92, 32, 62]} rect={[0, 34, 92, 37]} fill={PAINT[a].right} />
      <On side="right" at={[-46, -14, 0]} size={[92, 32, 62]} rect={[0, 34, 32, 37]} fill="#06122e" opacity={0.35} />
      {[16, 66].map((u) => (
        <On key={u} side="left" at={[-46, -14, 0]} size={[92, 32, 62]} rect={[u, 28, u + 10, 42]} fill={PAINT[b].top} />
      ))}
      <Box at={[-17, -1, 62]} size={[5, 6, 12]} c={b} />
      <Box at={[-17, -1, 74]} size={[34, 6, 5]} c={b} />
      <Box at={[12, -1, 62]} size={[5, 6, 12]} c={b} />
    </>
  ),
  store: (a, b) => (
    <>
      <Carton at={[-58, -30, 0]} size={[52, 58, 42]} c={b} tape={PAINT[a].top} label={false} />
      <Carton at={[0, -30, 0]} size={[56, 58, 42]} c={a} tape={PAINT[b].top} />
      <Carton at={[-42, -20, 42]} size={[62, 44, 34]} c="white" tape={PAINT[a].left} />
    </>
  ),
  heart: (a, b) => {
    const at = [-34, -34, 0] as const;
    const size = [68, 68, 50] as const;
    const lid = [-38, -38, 50] as const;
    const top = [76, 76, 14] as const;
    return (
      <>
        <Box at={at} size={size} c={a} />
        <On side="left" at={at} size={size} rect={[27, 0, 41, 50]} fill={PAINT[b].left} />
        <On side="right" at={at} size={size} rect={[27, 0, 41, 50]} fill={PAINT[b].right} />
        <Box at={lid} size={top} c={a} />
        <On side="left" at={lid} size={top} rect={[31, 0, 45, 14]} fill={PAINT[b].left} />
        <On side="right" at={lid} size={top} rect={[31, 0, 45, 14]} fill={PAINT[b].right} />
        <On side="top" at={lid} size={top} rect={[31, 0, 45, 76]} fill={PAINT[b].top} />
        <On side="top" at={lid} size={top} rect={[0, 31, 76, 45]} fill={PAINT[b].top} />
        <g fill={PAINT[b].left} stroke={PAINT[b].right} strokeWidth="2" strokeLinejoin="round">
          <path d="M0-64C-12-92-44-92-40-74-37-62-14-60 0-64Z" />
          <path d="M0-64C12-92 44-92 40-74 37-62 14-60 0-64Z" />
        </g>
        <ellipse cy="-65" rx="8" ry="6.5" fill={PAINT[b].top} />
      </>
    );
  },
  shirt: (a, b) => (
    <>
      {([a, "white", b, "white", a] as Paint[]).map((c, i) => (
        <Box key={i} at={[-42 + (i % 2) * 3, -34 + ((i + 1) % 2) * 2, i * 13]} size={[80, 62, 11]} c={c} />
      ))}
      <polygon points={[p(-14, -32, 63), p(10, -32, 63), p(-2, -8, 63)].join(" ")} fill={PAINT[b].top} />
      <polygon points={[p(-14, -32, 63), p(-2, -8, 63), p(-20, -14, 63)].join(" ")} fill="#ffffff" />
      <polygon points={[p(10, -32, 63), p(-2, -8, 63), p(16, -14, 63)].join(" ")} fill="#ffffff" />
      {[0, 12, 24].map((v) => (
        <ellipse key={v} cx={(-2 - (2 + v)) * X} cy={(-2 + 2 + v) / 2 - 63} rx="2.4" ry="1.5" fill="#ffffff" />
      ))}
    </>
  ),
  factory: (a, b) => {
    const at = [-44, -34, 11] as const;
    const size = [88, 66, 58] as const;
    return (
      <>
        <Pallet w={98} d={78} />
        <Box at={at} size={size} c={a} />
        {[14, 29, 44].map((v) => (
          <React.Fragment key={v}>
            <On side="left" at={at} size={size} rect={[0, v, 88, v + 1.6]} fill="#06122e" opacity={0.28} />
            <On side="right" at={at} size={size} rect={[0, v, 66, v + 1.6]} fill="#06122e" opacity={0.35} />
          </React.Fragment>
        ))}
        {[0, 78].map((u) => (
          <On key={u} side="left" at={at} size={size} rect={[u, 0, u + 10, 58]} fill={PAINT[b].left} />
        ))}
        {[0, 56].map((u) => (
          <On key={u} side="right" at={at} size={size} rect={[u, 0, u + 10, 58]} fill={PAINT[b].right} />
        ))}
        <polygon
          points={[p(-34, 32, 11), p(-24, 32, 11), p(34, 32, 69), p(24, 32, 69)].join(" ")}
          fill={PAINT[b].left}
        />
      </>
    );
  },
  home: (a, b) => (
    <>
      <Box at={[-40, -36, 6]} size={[80, 16, 62]} c={a} />
      <Box at={[-40, -36, 6]} size={[14, 66, 38]} c={a} />
      <Box at={[-26, -20, 6]} size={[52, 50, 14]} c={a} />
      <Box at={[-26, -20, 20]} size={[52, 48, 10]} c={b} />
      <Box at={[-14, -20, 30]} size={[30, 9, 26]} c="white" />
      <Box at={[26, -36, 6]} size={[14, 66, 38]} c={a} />
      <Box at={[-37, 23, 0]} size={[5, 5, 6]} c="deep" />
      <Box at={[32, 23, 0]} size={[5, 5, 6]} c="deep" />
    </>
  ),
  building: (a, b) => (
    <>
      <Pallet w={104} d={80} />
      {[0, 1, 2].map((i) =>
        [-40, 2].map((y) =>
          [-50, 1].map((x) => (
            <React.Fragment key={`${i}${x}${y}`}>
              <Box at={[x, y - 1, 11 + i * 17]} size={[48, 38, 15]} c={i === 1 ? "white" : a} />
              <On
                side="left"
                at={[x, y - 1, 11 + i * 17]}
                size={[48, 38, 15]}
                rect={[16, 0, 32, 15]}
                fill={PAINT[b].left}
              />
              <On
                side="top"
                at={[x, y - 1, 11 + i * 17]}
                size={[48, 38, 15]}
                rect={[16, 0, 32, 38]}
                fill={PAINT[b].top}
              />
            </React.Fragment>
          )),
        ),
      )}
    </>
  ),
  "shopping-bag": (a, b) => (
    <>
      <path
        d="M-12-88C-14-122 20-122 20-72"
        fill="none"
        stroke={PAINT[b].right}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <Box at={[-34, -20, 0]} size={[68, 40, 76]} c={a} />
      <polygon
        points={[p(-34, -20, 76), p(34, -20, 76), p(34, 20, 76), p(-34, 20, 76)].join(" ")}
        fill="#06122e"
        opacity={0.5}
      />
      <Box at={[-20, -12, 66]} size={[30, 24, 20]} c="white" />
      <polygon points={[p(-34, 20, 56), p(34, 20, 56), p(34, 20, 76), p(-34, 20, 76)].join(" ")} fill={PAINT[a].left} />
      <polygon
        points={[p(34, -20, 56), p(34, 20, 56), p(34, 20, 76), p(34, -20, 76)].join(" ")}
        fill={PAINT[a].right}
      />
      <On side="left" at={[-34, -20, 0]} size={[68, 40, 76]} rect={[20, 22, 48, 50]} fill={PAINT[b].top} />
      <path d="M-34-62C-36-96 2-90 4-46" fill="none" stroke={PAINT[b].top} strokeWidth="4.5" strokeLinecap="round" />
    </>
  ),
  user: (a, b) => (
    <>
      <Carton at={[-38, -38, 0]} size={[76, 76, 46]} c={a} tape={PAINT[b].top} />
      <ellipse cy="-46" rx="12" ry="6" fill="#06122e" opacity={0.25} />
      <path d="M0-50C-9-64-21-73-21-87a21 21 0 0 1 42 0C21-73 9-64 0-50Z" fill={PAINT[b].left} />
      <circle cy="-88" r="8.5" fill="#ffffff" />
    </>
  ),
  smartphone: (a, b) => {
    const at = [-44, 14, 0] as const;
    const size = [54, 8, 96] as const;
    return (
      <>
        <Carton at={[-10, -50, 0]} size={[58, 54, 44]} c={a} tape={PAINT[b].top} label={false} />
        <Box at={at} size={size} c="deep" />
        <On side="left" at={at} size={size} rect={[4, 6, 50, 90]} fill="#ffffff" />
        <On side="left" at={at} size={size} rect={[4, 52, 50, 90]} fill={PAINT[b].left} />
        <On side="left" at={at} size={size} rect={[10, 38, 40, 43]} fill="#0a1a3f" />
        <On side="left" at={at} size={size} rect={[10, 29, 44, 32]} fill="#94a0b8" />
        <On side="left" at={at} size={size} rect={[10, 12, 44, 22]} fill={PAINT.blue.right} />
      </>
    );
  },
  globe: (a, b) => {
    const at = [-66, -24, 6] as const;
    const size = [130, 50, 54] as const;
    return (
      <>
        <Box at={at} size={size} c={a} />
        {Array.from({ length: 15 }, (_, i) => (
          <On
            key={i}
            side="left"
            at={at}
            size={size}
            rect={[6 + i * 8, 5, 9 + i * 8, 49]}
            fill={PAINT[a].right}
            opacity={0.6}
          />
        ))}
        <On side="left" at={at} size={size} rect={[34, 18, 92, 38]} fill={PAINT[b].top} />
        <On side="left" at={at} size={size} rect={[42, 25, 84, 31]} fill="#0a1a3f" />
        <On side="right" at={at} size={size} rect={[24, 3, 26, 51]} fill="#06122e" opacity={0.45} />
        {[8, 18, 31, 41].map((u) => (
          <On key={u} side="right" at={at} size={size} rect={[u, 5, u + 1.8, 49]} fill="#ffffff" opacity={0.7} />
        ))}
      </>
    );
  },
};

/** The object that stands for a kind of sender. Decorative: the words beside it say the same. */
export function SentObject({
  icon,
  a,
  b,
  className,
}: {
  icon: ServiceIconName;
  a: Paint;
  b: Paint;
  className?: string;
}) {
  const draw = OBJECTS[icon] ?? OBJECTS.user!;
  return (
    <svg viewBox="-110 -112 220 180" aria-hidden className={className}>
      <g transform="translate(0 6)">
        <ellipse className="sent-shadow" cx="0" cy="26" rx="92" ry="34" fill="#06122e" opacity={0.18} />
        <g className="sent-object">{draw(a, b)}</g>
      </g>
    </svg>
  );
}
