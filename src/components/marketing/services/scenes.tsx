import * as React from "react";

import { Box, Carton, On, PAINT } from "./iso";

const X = 0.866;
const p = (x: number, y: number, z: number) => `${((x - y) * X).toFixed(1)},${((x + y) / 2 - z).toFixed(1)}`;

/** A parcel packed the right way: square, sealed along every seam, labelled, arrows up. */
export function WellPacked({ className }: { className?: string }) {
  const at = [-58, -52, 0] as const;
  const size = [116, 104, 78] as const;
  return (
    <svg viewBox="-135 -160 270 255" aria-hidden className={className}>
      <ellipse cy="22" rx="112" ry="52" fill="#06122e" opacity="0.28" />
      <Carton at={at} size={size} c="gold" tape="#fff4d1" />
      {/* The tape along both edges makes the H. */}
      {[0, 107].map((u) => (
        <On key={u} side="top" at={at} size={size} rect={[u, 0, u + 9, 104]} fill="#fff4d1" opacity={0.9} />
      ))}
      <On side="left" at={at} size={size} rect={[107, 58, 116, 78]} fill="#fff4d1" opacity={0.85} />
      <On side="right" at={at} size={size} rect={[0, 58, 9, 78]} fill="#fff4d1" opacity={0.75} />
      {/* This way up. */}
      {[14, 34].map((u) => (
        <React.Fragment key={u}>
          <polygon
            points={[p(58, 52 - u, 40), p(58, 52 - u - 14, 40), p(58, 52 - u - 7, 52)].join(" ")}
            fill="#0a1a3f"
          />
          <On side="right" at={at} size={size} rect={[u + 4.5, 26, u + 9.5, 41]} fill="#0a1a3f" />
        </React.Fragment>
      ))}
      <On side="right" at={at} size={size} rect={[12, 19, 50, 22]} fill="#0a1a3f" />
      <g transform="translate(66 -100)">
        <circle r="25" fill="#ffffff" />
        <path
          d="M-11 1-3 9 12-8"
          fill="none"
          stroke="#1b3fa0"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

/** The same parcel packed badly: overfull, not sealed, torn and leaking. */
export function BadlyPacked({ className }: { className?: string }) {
  const at = [-54, -48, 0] as const;
  const size = [108, 96, 62] as const;
  const z = 62;
  const side = PAINT.gold;
  return (
    <svg viewBox="-135 -160 270 255" aria-hidden className={className}>
      <ellipse cy="22" rx="112" ry="52" fill="#06122e" opacity="0.12" />
      <path d="M-84 40c-26 2-34 16-14 24s50 10 66 2 6-20-14-22-22-5-38-4Z" fill="#6d95f5" opacity="0.75" />
      {/* Far flaps, then what is stuffed inside, then the near sides. */}
      <polygon
        points={[p(-54, -48, z), p(54, -48, z), p(66, -78, z + 18), p(-46, -80, z + 24)].join(" ")}
        fill={side.top}
      />
      <polygon
        points={[p(-54, -48, z), p(-54, 48, z), p(-88, 38, z + 12), p(-86, -50, z + 22)].join(" ")}
        fill={side.left}
      />
      <polygon points={[p(-54, -48, z), p(54, -48, z), p(54, 48, z), p(-54, 48, z)].join(" ")} fill="#7a5400" />
      <g transform="rotate(-16 -34 -70)">
        <rect x="-50" y="-112" width="30" height="66" rx="9" fill="#2e63e6" />
        <rect x="-42" y="-128" width="14" height="18" rx="3" fill="#142f7a" />
        <rect x="-50" y="-92" width="30" height="24" fill="#ffffff" />
      </g>
      <Box at={[-6, -40, 48]} size={[40, 34, 44]} c="white" />
      <Box at={[-14, -2, 40]} size={[34, 34, 36]} c="blue" />
      <circle cx="46" cy="-66" r="19" fill="#c6d0e4" />
      <circle cx="41" cy="-71" r="10" fill="#e8ecf3" />
      <polygon points={[p(-54, 48, 0), p(54, 48, 0), p(54, 48, z), p(-54, 48, z)].join(" ")} fill={side.left} />
      <polygon points={[p(54, -48, 0), p(54, 48, 0), p(54, 48, z), p(54, -48, z)].join(" ")} fill={side.right} />
      <polygon
        points={[p(-54, 48, z), p(54, 48, z), p(60, 80, z - 20), p(-44, 82, z - 26)].join(" ")}
        fill={side.top}
      />
      <polygon points={[p(54, -48, z), p(54, 48, z), p(88, 42, z - 14), p(84, -46, z - 6)].join(" ")} fill="#e09c00" />
      <path d="M34 28l7-11-4-9 9-10-3-9" fill="none" stroke="#5c3f00" strokeWidth="3" strokeLinejoin="round" />
      <On side="left" at={at} size={size} rect={[14, 6, 50, 26]} fill="#ffffff" opacity={0.75} />
      <g transform="translate(78 -104)">
        <circle r="25" fill="#dc2626" />
        <path d="M-9-9 9 9M9-9-9 9" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** What the screening looks for, drawn as an airport X-ray sees it. `flagged` is the layer that lights up. */
function Contents({ flagged = false }: { flagged?: boolean }) {
  const bad = flagged ? "#ffc21a" : "#6d95f5";
  const soft = flagged ? 0.28 : 0.22;
  const item = {
    fill: bad,
    fillOpacity: soft,
    stroke: bad,
    strokeWidth: 2.5,
    strokeLinejoin: "round",
    strokeLinecap: "round",
  } as const;
  return (
    <>
      {/* Spray can */}
      <g {...item} transform="rotate(-9 150 250)">
        <rect x="122" y="176" width="56" height="150" rx="10" />
        <path d="M126 176c0-20 14-26 24-26s24 6 24 26" />
        <rect x="140" y="130" width="20" height="20" rx="4" />
        <path d="M122 214h56M122 292h56" />
      </g>
      {/* Batteries */}
      <g {...item}>
        <rect x="232" y="258" width="94" height="68" rx="8" />
        <rect x="248" y="246" width="16" height="12" rx="2" />
        <rect x="294" y="246" width="16" height="12" rx="2" />
        <path d="M284 268l-14 24h18l-10 24" />
      </g>
      {/* Perfume */}
      <g {...item} transform="rotate(12 400 200)">
        <rect x="362" y="166" width="76" height="80" rx="16" />
        <rect x="386" y="140" width="28" height="26" rx="4" />
        <path d="M362 200c20-10 34 10 76 0" />
      </g>
      {/* Banknotes */}
      <g {...item} transform="rotate(-6 460 300)">
        <rect x="396" y="268" width="128" height="58" rx="6" />
        <rect x="404" y="260" width="128" height="58" rx="6" />
        <circle cx="468" cy="289" r="15" />
      </g>
    </>
  );
}

export function XRay({ className }: { className?: string }) {
  const mark = { fill: "none", stroke: "#ffc21a", strokeWidth: 3, strokeLinecap: "round" } as const;
  const corners = (x: number, y: number, w: number, h: number) =>
    `M${x} ${y + 16}V${y}h16M${x + w - 16} ${y}h16v16M${x + w} ${y + h - 16}v16h-16M${x + 16} ${y + h}H${x}v-16`;
  return (
    <svg viewBox="0 0 640 440" aria-hidden className={className}>
      <defs>
        <linearGradient id="xray-beam" x1="0" x2="1">
          <stop offset="0" stopColor="#6d95f5" stopOpacity="0" />
          <stop offset="0.92" stopColor="#6d95f5" stopOpacity="0.38" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      {/* The parcel and the harmless things in it */}
      <g fill="#2e63e6" stroke="#6d95f5" strokeWidth="2.5" strokeLinejoin="round">
        <rect x="70" y="96" width="500" height="256" rx="18" fillOpacity="0.14" />
        <path d="M70 128h500M320 96v32" fill="none" />
        <g fillOpacity="0.2">
          <path d="M208 160c18-14 60-14 76 0l22 18-14 20-14-8v54h-64v-54l-14 8-14-20Z" />
          <rect x="452" y="150" width="80" height="58" rx="6" />
          <path d="M452 170h80M466 184h36M466 194h24" fill="none" />
        </g>
      </g>
      <g className="xray-plain">
        <Contents />
      </g>
      <g className="xray-found">
        <Contents flagged />
        <path d={corners(104, 116, 98, 222)} {...mark} />
        <path d={corners(220, 234, 118, 104)} {...mark} />
        <path d={corners(346, 128, 104, 132)} {...mark} />
        <path d={corners(388, 250, 156, 92)} {...mark} />
      </g>
      {/* The belt */}
      <g fill="#142f7a">
        <rect x="24" y="364" width="592" height="14" rx="7" fill="#2450c4" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={52 + i * 48.7} cy="394" r="9" />
        ))}
      </g>
      <rect className="xray-beam" x="-90" y="66" width="90" height="298" fill="url(#xray-beam)" />
    </svg>
  );
}
