import * as React from "react";

import type { EmptyStateVariant } from "./catalog";

type IllustrationProps = {
  variant: EmptyStateVariant;
  size?: number;
  className?: string;
};

type BoxProps = {
  x: number;
  y: number;
  w?: number;
  h?: number;
  className?: string;
  plain?: boolean;
  tilt?: number;
};

function Shadow({ cx = 120, cy = 139, rx = 58 }: { cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry="7" fill="var(--es-shadow)" />;
}

function Boxy({ x, y, w = 60, h = 48, className = "", plain = false, tilt = 0 }: BoxProps) {
  return (
    <g className={className} transform={`translate(${x} ${y}) rotate(${tilt} ${w / 2} ${h / 2})`}>
      <path
        d={`M3 11  ${w / 2} 2 ${w - 3} 11v${h - 14}H3z`}
        fill="var(--es-light)"
        stroke="var(--es-ink)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d={`M3 11 ${w / 2} 20 ${w - 3} 11M${w / 2} 20v${h - 3}`} fill="none" stroke="var(--es-blue)" strokeWidth="2" />
      <path d={`M${w / 2 - 7} 4h14v11l-7 4-7-4z`} fill="var(--es-gold)" opacity=".95" />
      {!plain ? (
        <g fill="var(--es-ink)">
          <circle cx={w / 2 - 8} cy={h - 13} r="2.1" />
          <circle cx={w / 2 + 8} cy={h - 13} r="2.1" />
        </g>
      ) : null}
    </g>
  );
}

function ParcelStack({ x, y, count = 2 }: { x: number; y: number; count?: number }) {
  const boxes = Array.from({ length: count }, (_, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    return (
      <g key={index} transform={`translate(${x + col * 40 - row * 3} ${y + row * 32})`}>
        <path d="M2 10 22 2l20 8v23H2z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="m2 10 20 8 20-8M22 18v15M18 4l20 9" fill="none" stroke="var(--es-blue)" strokeWidth="2" />
      </g>
    );
  });
  return <g>{boxes}</g>;
}

function Van({ x = 62, y = 77, w = 118, className = "" }: { x?: number; y?: number; w?: number; className?: string }) {
  const h = w * 0.43;
  return (
    <g className={className} transform={`translate(${x} ${y})`}>
      <path
        d={`M4 ${h * 0.25}q0-7 8-7h${w * 0.55}v${h * 0.48}H4zM${w * 0.57} ${h * 0.26}h${w * 0.19}l${w * 0.2} ${h * 0.19}v${h * 0.27}H${w * 0.57}z`}
        fill="var(--es-white)"
        stroke="var(--es-ink)"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d={`M${w * 0.61} ${h * 0.31}h${w * 0.13}l${w * 0.12} ${h * 0.13}h-${w * 0.25}z`} fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="1.6" />
      <path d={`M9 ${h * 0.53}h${w * 0.93}v${h * 0.11}H9z`} fill="var(--es-blue)" />
      <circle cx={w * 0.23} cy={h * 0.75} r={h * 0.16} fill="var(--es-ink)" />
      <circle cx={w * 0.23} cy={h * 0.75} r={h * 0.065} fill="var(--es-gold)" />
      <circle cx={w * 0.75} cy={h * 0.75} r={h * 0.16} fill="var(--es-ink)" />
      <circle cx={w * 0.75} cy={h * 0.75} r={h * 0.065} fill="var(--es-gold)" />
    </g>
  );
}

function Pin({ x, y, className = "", question = false }: { x: number; y: number; className?: string; question?: boolean }) {
  return (
    <g className={className} transform={`translate(${x} ${y})`}>
      <path d="M20 1C9 1 2 9 2 19c0 13 18 31 18 31s18-18 18-31C38 9 31 1 20 1Z" fill="var(--es-gold)" stroke="var(--es-ink)" strokeWidth="2.6" />
      {question ? (
        <path d="M15 15c0-6 10-7 10-1 0 4-5 4-5 9m0 5v1" fill="none" stroke="var(--es-ink)" strokeWidth="2.8" strokeLinecap="round" />
      ) : (
        <circle cx="20" cy="19" r="6" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2" />
      )}
    </g>
  );
}

function Phone({ x, y, className = "", w = 39, h = 67 }: { x: number; y: number; className?: string; w?: number; h?: number }) {
  return (
    <g className={className} transform={`translate(${x} ${y})`}>
      <rect x="1" y="1" width={w} height={h} rx="7" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.5" />
      <rect x="5" y="9" width={w - 8} height={h - 22} rx="3" fill="var(--es-light)" />
      <path d={`M${w / 2 - 5} 5h10`} stroke="var(--es-ink)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx={w / 2} cy={h - 6} r="2" fill="var(--es-ink)" />
    </g>
  );
}

function Courier({ x = 110, y = 62, className = "", sitting = false }: { x?: number; y?: number; className?: string; sitting?: boolean }) {
  return (
    <g className={className} transform={`translate(${x} ${y})`} stroke="var(--es-ink)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="18" cy="14" r="12" fill="var(--es-light)" />
      <path d="M7 10q2-12 22-8l4 9H7z" fill="var(--es-blue)" />
      <circle cx="14" cy="16" r="1.4" fill="var(--es-ink)" stroke="none" />
      <circle cx="22" cy="16" r="1.4" fill="var(--es-ink)" stroke="none" />
      <path d="M6 35q12-8 25 0l4 30H2z" fill="var(--es-blue)" />
      {sitting ? (
        <>
          <path d="m8 63-7 15 22 2 7-15M30 63l14 10-3 5-24-5" fill="none" />
          <path d="M4 42 0 56M32 42l12 9" fill="none" />
        </>
      ) : (
        <>
          <path d="m7 62-2 22M30 62l8 22M6 41-5 55M33 41l9 15" fill="none" />
        </>
      )}
    </g>
  );
}

function Magnifier({ x, y, className = "" }: { x: number; y: number; className?: string }) {
  return (
    <g className={className} transform={`translate(${x} ${y})`}>
      <circle cx="24" cy="24" r="18" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="3" />
      <path d="m37 38 15 15" stroke="var(--es-blue)" strokeWidth="7" strokeLinecap="round" />
      <path d="m37 38 15 15" stroke="var(--es-ink)" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

function Shield({ x = 92, y = 41, className = "" }: { x?: number; y?: number; className?: string }) {
  return (
    <g className={className} transform={`translate(${x} ${y})`}>
      <path d="M28 2 52 10v20c0 18-14 30-24 35C18 60 4 48 4 30V10z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" strokeLinejoin="round" />
      <path d="m16 31 8 8 16-18" fill="none" stroke="var(--es-blue)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Motorcycle({ x = 68, y = 99, className = "" }: { x?: number; y?: number; className?: string }) {
  return (
    <g className={className} transform={`translate(${x} ${y})`} fill="none" stroke="var(--es-ink)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="31" r="9" fill="var(--es-white)" />
      <circle cx="73" cy="31" r="9" fill="var(--es-white)" />
      <path d="M12 30 27 18h19l12 12H40L28 17m18 2 9-8h9m-21 8 9 11" />
      <path d="M27 17q1-8 14-8l8 8" fill="var(--es-blue)" />
      <rect x="42" y="0" width="26" height="20" rx="3" fill="var(--es-blue)" />
      <path d="M4 8q12-10 24 0" />
    </g>
  );
}

function DeviceCloud({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M13 31H7a7 7 0 0 1 1-14 11 11 0 0 1 21-3 9 9 0 0 1 4 17H27" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M20 21v21m-7-7 7 7 7-7" fill="none" stroke="var(--es-blue)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Bell({ x, y, className = "" }: { x: number; y: number; className?: string }) {
  return (
    <g className={className} transform={`translate(${x} ${y})`}>
      <path d="M10 39q5-6 5-19a13 13 0 0 1 26 0q0 13 6 19l4 5H6z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" strokeLinejoin="round" />
      <path d="M24 49q3 7 8 0" fill="none" stroke="var(--es-blue)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="28" cy="8" r="2" fill="var(--es-gold)" />
    </g>
  );
}

function CheckMark({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <path d={`m${x} ${y + 7 * size} ${5 * size} ${5 * size} ${11 * size} ${-13 * size}`} fill="none" stroke="var(--es-blue)" strokeWidth={3 * size} strokeLinecap="round" strokeLinejoin="round" />;
}

function Scene({ variant }: { variant: EmptyStateVariant }) {
  switch (variant) {
    case "no-shipments":
      return (
        <>
          <path d="M37 118h166M49 123v12m142-12v12" stroke="var(--es-ink)" strokeWidth="3" strokeLinecap="round" />
          <Boxy x={87} y={57} w={66} h={54} className="es-sway" />
          <Shadow cy={139} />
        </>
      );
    case "no-active-shipments":
      return (
        <>
          <Van x={76} y={88} w={126} />
          <Courier x={51} y={63} sitting className="es-bob" />
          <Shadow cx={141} cy={137} rx={82} />
        </>
      );
    case "no-addresses":
      return (
        <>
          <path d="M43 117q27-14 54 0t53 0 48 0M54 96h138M75 73h111" fill="none" stroke="var(--es-blue)" strokeWidth="2" strokeDasharray="5 7" opacity=".48" />
          <path d="M65 69v52m47-52v52m48-52v52" stroke="var(--es-light)" strokeWidth="3" />
          <Pin x={97} y={28} className="es-bounce" />
          <Shadow cx={118} cy={139} rx={58} />
        </>
      );
    case "no-payments":
      return (
        <>
          <path d="M81 33h78v91H81z" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.6" />
          <path d="M95 51h49m-49 13h39m-39 14h47" stroke="var(--es-slate)" strokeWidth="3" strokeLinecap="round" />
          <path d="M93 99h46" stroke="var(--es-blue)" strokeWidth="4" strokeDasharray="4 6" className="es-dash" />
          <path d="M81 124q39 5 78 0v9q-39 8-78 0z" fill="var(--es-light)" className="es-slide" />
          <Shadow cy={141} rx={45} />
        </>
      );
    case "no-notifications":
      return (
        <>
          <Bell x={87} y={42} className="es-sway" />
          <path d="m159 41 7-8m1 18 11-2m-23-20-1-10" fill="none" stroke="var(--es-gold)" strokeWidth="3" strokeLinecap="round" />
          <text x="156" y="86" fill="var(--es-blue)" fontFamily="sans-serif" fontSize="17" fontWeight="700" className="es-float">z z</text>
          <Shadow cy={139} rx={43} />
        </>
      );
    case "no-tickets":
      return (
        <>
          <path d="M57 41h119q10 0 10 10v42q0 10-10 10h-49l-22 21V103H57q-10 0-10-10V51q0-10 10-10z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" strokeLinejoin="round" />
          <circle cx="112" cy="73" r="21" fill="var(--es-white)" stroke="var(--es-blue)" strokeWidth="2.5" className="es-pulse" />
          <CheckMark x={102} y={67} size={1.2} />
          <Shadow cy={140} rx={55} />
        </>
      );
    case "no-buy-and-ship":
      return (
        <>
          <path d="M75 76h54l8 52H69z" fill="var(--es-gold-light)" stroke="var(--es-ink)" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M86 77q0-18 16-18t16 18" fill="none" stroke="var(--es-blue)" strokeWidth="3" />
          <Boxy x={103} y={84} w={55} h={47} className="es-float" />
          <Shadow cx={120} cy={141} rx={51} />
        </>
      );
    case "no-claims":
    case "admin-no-claims":
      return (
        <>
          <circle cx="120" cy="80" r="51" fill="var(--es-gold-light)" opacity=".72" className="es-glow" />
          <Shield x={92} y={42} className="es-pulse" />
          <Shadow cy={141} rx={43} />
        </>
      );
    case "no-receive":
      return (
        <>
          <path d="M51 71h130v61H51z" fill="var(--es-blue)" stroke="var(--es-ink)" strokeWidth="2.8" />
          <path d="M60 77h111v39H60z" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2" />
          <Boxy x={85} y={46} w={61} h={51} className="es-bob" />
          <path d="M49 117h134" stroke="var(--es-ink)" strokeWidth="4" />
          <Shadow cy={141} rx={65} />
        </>
      );
    case "wallet-empty":
      return (
        <>
          <path d="M58 60q0-12 14-12h99v78H63q-9 0-9-9z" fill="var(--es-blue)" stroke="var(--es-ink)" strokeWidth="2.8" />
          <path d="M61 69h107v52H67q-6 0-6-7z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2" />
          <path d="M137 79h41q7 0 7 7v20q0 7-7 7h-41q-9 0-9-9V88q0-9 9-9z" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.4" />
          <circle cx="148" cy="96" r="3" fill="var(--es-blue)" />
          <circle cx="155" cy="43" r="11" fill="var(--es-gold)" stroke="var(--es-ink)" strokeWidth="2" className="es-drop" />
          <Shadow cy={141} rx={63} />
        </>
      );
    case "search-no-results":
      return (
        <>
          <Magnifier x={132} y={32} className="es-sweep" />
          <Boxy x={61} y={81} w={51} h={42} className="es-sway" />
          <path d="M53 72h30m-29 10 10-8m-10 16 10-6" stroke="var(--es-gold)" strokeWidth="2.8" strokeLinecap="round" />
          <Shadow cy={141} rx={58} />
        </>
      );
    case "tracking-not-found":
      return (
        <>
          <path d="M43 120q38-32 75 0t78 0" fill="none" stroke="var(--es-blue)" strokeWidth="3" strokeDasharray="7 8" className="es-route" />
          <Pin x={142} y={35} question className="es-pulse" />
          <circle cx="61" cy="89" r="9" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2" />
          <Shadow cy={141} rx={55} />
        </>
      );
    case "route-unavailable":
      return (
        <>
          <path d="M26 125h188M58 121V55m124 66V55" stroke="var(--es-ink)" strokeWidth="6" strokeLinecap="round" />
          <path d="M37 123h165" stroke="var(--es-gold)" strokeWidth="2" strokeDasharray="9 9" />
          <path d="m60 72 105-33" stroke="var(--es-blue)" strokeWidth="8" strokeLinecap="round" />
          <path d="m60 72 105-33" stroke="var(--es-ink)" strokeWidth="2" strokeLinecap="round" />
          <Pin x={87} y={35} className="es-float" />
          <Shadow cy={140} rx={83} />
        </>
      );
    case "filters-no-match":
      return (
        <>
          <path d="M58 38h124l-48 54v34l-29 14V92z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.8" strokeLinejoin="round" />
          <Boxy x={95} y={71} w={44} h={37} className="es-sway" />
          <Shadow cy={141} rx={61} />
        </>
      );
    case "biz-no-shipments":
      return (
        <>
          <ParcelStack x={69} y={74} count={4} />
          <path d="M58 130h126" stroke="var(--es-ink)" strokeWidth="3" strokeLinecap="round" />
          <Shadow cy={140} rx={72} />
        </>
      );
    case "biz-no-team":
      return (
        <>
          <path d="M45 107h150M59 110v26m122-26v26" stroke="var(--es-ink)" strokeWidth="3" strokeLinecap="round" />
          <path d="M67 74h44v29H67zM130 74h44v29h-44z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.5" />
          <path d="M77 74V61q0-10 12-10t12 10v13m40 0V61q0-10 12-10t12 10v13" fill="none" stroke="var(--es-blue)" strokeWidth="3" />
          <path d="M94 107v24m54-24v24" stroke="var(--es-ink)" strokeWidth="3" />
          <Shadow cy={141} rx={80} />
        </>
      );
    case "biz-no-api-keys":
      return (
        <>
          <rect x="90" y="72" width="70" height="54" rx="9" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" />
          <path d="M103 72V58q0-22 22-22t22 22v14" fill="none" stroke="var(--es-blue)" strokeWidth="6" />
          <circle cx="125" cy="94" r="5" fill="var(--es-ink)" />
          <path d="M125 99v11" stroke="var(--es-ink)" strokeWidth="3" />
          <g className="es-float" transform="translate(49 47) rotate(-30)">
            <circle cx="20" cy="20" r="12" fill="var(--es-gold)" stroke="var(--es-ink)" strokeWidth="2.5" />
            <path d="M31 20h41m-12 0v9m-9-9v7" stroke="var(--es-ink)" strokeWidth="5" strokeLinecap="round" />
          </g>
          <Shadow cy={140} rx={49} />
        </>
      );
    case "biz-no-webhooks":
      return (
        <>
          <path d="M72 50v22q0 14 14 14h15m52 0h18q13 0 13 13v22" fill="none" stroke="var(--es-blue)" strokeWidth="7" strokeLinecap="round" />
          <path d="M72 50v22q0 14 14 14h15m52 0h18q13 0 13 13v22" fill="none" stroke="var(--es-ink)" strokeWidth="2" strokeDasharray="5 6" className="es-dash" />
          <path d="M54 35h35v22H54zM102 76h37v20h-37zM169 119h35v22h-35z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.4" />
          <path d="M63 35v-9m17 9v-9m32 50v-9m16 9v-9m29 62v-9m17 9v-9" stroke="var(--es-ink)" strokeWidth="3" />
          <Shadow cy={148} rx={75} />
        </>
      );
    case "biz-no-analytics":
      return (
        <>
          <path d="M51 122h143M67 122V92h23v30m18 0V68h23v54m18 0V48h23v74" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" strokeLinejoin="round" className="es-grow-bars" />
          <path d="M64 51h104" stroke="var(--es-gold)" strokeWidth="3" strokeDasharray="5 7" />
          <Shadow cy={141} rx={69} />
        </>
      );
    case "biz-no-invoices":
      return (
        <>
          <path d="M57 68h53l11 12h61v48H57z" fill="var(--es-blue)" stroke="var(--es-ink)" strokeWidth="2.7" strokeLinejoin="round" />
          <path d="M71 52h83v73H71z" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.5" className="es-slide" />
          <path d="M85 72h54m-54 13h48m-48 13h50" stroke="var(--es-slate)" strokeWidth="3" strokeLinecap="round" />
          <Shadow cy={140} rx={68} />
        </>
      );
    case "bulk-upload-idle":
      return (
        <>
          <rect x="50" y="92" width="140" height="42" rx="9" fill="var(--es-light)" stroke="var(--es-blue)" strokeWidth="2.5" strokeDasharray="7 7" className="es-dash" />
          <g className="es-float">
            <rect x="89" y="31" width="62" height="77" rx="5" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.7" />
            <path d="M102 51h36m-36 13h36m-36 13h36m-26-24v37m14-37v37" stroke="var(--es-blue)" strokeWidth="2.3" />
            <path d="M103 89h35" stroke="var(--es-gold)" strokeWidth="3" />
          </g>
          <Shadow cy={142} rx={67} />
        </>
      );
    case "rider-offline":
      return (
        <>
          <path d="M175 37a19 19 0 1 0 19 31 22 22 0 0 1-19-31" fill="var(--es-gold)" />
          <Motorcycle x={75} y={84} />
          <path d="M38 128h164" stroke="var(--es-ink)" strokeWidth="2.5" strokeDasharray="5 7" />
          <Shadow cy={139} rx={75} />
        </>
      );
    case "rider-no-jobs":
      return (
        <>
          <circle cx="91" cy="94" r="27" fill="none" stroke="var(--es-blue)" strokeWidth="2.5" opacity=".35" className="es-radar" />
          <circle cx="91" cy="94" r="42" fill="none" stroke="var(--es-blue)" strokeWidth="2" opacity=".18" className="es-radar es-delay" />
          <Motorcycle x={56} y={91} />
          <Courier x={88} y={49} className="es-bob" />
          <Phone x={170} y={51} w={31} h={54} />
          <Shadow cy={141} rx={79} />
        </>
      );
    case "rider-no-earnings":
      return (
        <>
          <path d="M84 50h72v75q0 9-9 9H93q-9 0-9-9z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.8" />
          <path d="M84 68q36 20 72 0" fill="none" stroke="var(--es-blue)" strokeWidth="3" />
          <path d="M104 49V35q16-12 32 0v14" fill="none" stroke="var(--es-ink)" strokeWidth="3" />
          <circle cx="120" cy="92" r="14" fill="var(--es-gold-light)" stroke="var(--es-gold)" strokeWidth="3" />
          <path d="M120 83v18m-6-13q6-7 12 0m-12 9q6 7 12 0" stroke="var(--es-gold)" strokeWidth="2" fill="none" />
          <Shadow cy={142} rx={48} />
        </>
      );
    case "rider-pending-sync":
      return (
        <>
          <Phone x={69} y={50} className="es-float" />
          <DeviceCloud x={128} y={60} />
          <path d="M101 117h73" stroke="var(--es-blue)" strokeWidth="3" strokeDasharray="5 7" className="es-dash" />
          <Shadow cy={141} rx={67} />
        </>
      );
    case "partner-no-contracts":
      return (
        <>
          <rect x="79" y="29" width="82" height="106" rx="7" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.8" />
          <path d="M96 56h48m-48 17h48m-48 17h48m-48 17h28" stroke="var(--es-slate)" strokeWidth="3" strokeLinecap="round" />
          <path d="M101 31v-8h38v8" fill="var(--es-gold-light)" stroke="var(--es-ink)" strokeWidth="2.5" />
          <Shadow cy={142} rx={46} />
        </>
      );
    case "partner-no-settlements":
      return (
        <>
          <rect x="50" y="51" width="142" height="83" rx="12" fill="var(--es-blue)" stroke="var(--es-ink)" strokeWidth="2.8" />
          <path d="M53 69h135v16H53z" fill="var(--es-gold)" />
          <rect x="70" y="98" width="36" height="16" rx="3" fill="var(--es-light)" />
          <path d="M146 112h25" stroke="var(--es-white)" strokeWidth="3" strokeLinecap="round" />
          <Shadow cy={141} rx={75} />
        </>
      );
    case "admin-no-exceptions":
      return (
        <>
          <rect x="63" y="37" width="114" height="95" rx="10" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.6" />
          {[58, 80, 102].map((y) => (
            <g key={y}>
              <circle cx="83" cy={y} r="7" fill="var(--es-light)" stroke="var(--es-blue)" strokeWidth="1.8" />
              <CheckMark x={79} y={y - 4} size={0.45} />
              <path d={`M101 ${y}h52`} stroke="var(--es-slate)" strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
          <Shadow cy={141} rx={63} />
        </>
      );
    case "admin-no-approvals":
      return (
        <>
          <path d="M44 83h152v48H44z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.8" />
          <path d="M60 83V66h120v17M52 83l68 30 68-30" fill="none" stroke="var(--es-blue)" strokeWidth="3" strokeLinejoin="round" />
          <path d="M105 64q15-16 30 0" fill="none" stroke="var(--es-gold)" strokeWidth="4" strokeLinecap="round" className="es-float" />
          <Shadow cy={141} rx={79} />
        </>
      );
    case "admin-no-tickets":
      return (
        <>
          <path d="M66 114h108M77 116v15m85-15v15" stroke="var(--es-ink)" strokeWidth="3" strokeLinecap="round" />
          <rect x="84" y="68" width="72" height="42" rx="8" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.6" />
          <path d="M97 70V59q0-20 23-20t23 20v11" fill="none" stroke="var(--es-blue)" strokeWidth="6" />
          <circle cx="120" cy="88" r="12" fill="var(--es-white)" />
          <path d="M114 88h12" stroke="var(--es-blue)" strokeWidth="3" strokeLinecap="round" />
          <Shadow cy={142} rx={59} />
        </>
      );
    case "admin-no-audit":
      return (
        <>
          <rect x="55" y="44" width="95" height="82" rx="6" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.5" />
          <path d="M70 64h62m-62 16h47m-47 16h58" stroke="var(--es-slate)" strokeWidth="3" strokeLinecap="round" />
          <Magnifier x={128} y={68} className="es-sweep" />
          <Shadow cy={141} rx={74} />
        </>
      );
    case "pending-approval":
      return (
        <>
          <path d="M59 35h90v99H59z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" />
          <circle cx="132" cy="86" r="3" fill="var(--es-gold)" />
          <Boxy x={41} y={88} w={49} h={41} className="es-sway" />
          <path d="M170 67q25 22 0 43m8-51q38 31 0 60" fill="none" stroke="var(--es-blue)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M175 69v20h18V69l-9-11z" fill="var(--es-gold-light)" stroke="var(--es-ink)" strokeWidth="2" className="es-turn" />
          <Shadow cy={142} rx={70} />
        </>
      );
    case "verification-required":
      return (
        <>
          <rect x="56" y="49" width="128" height="81" rx="10" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.8" />
          <circle cx="82" cy="81" r="13" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2" />
          <path d="M67 110q15-20 30 0m17-27h53m-53 17h44" fill="none" stroke="var(--es-blue)" strokeWidth="3" strokeLinecap="round" />
          <path d="M57 71h127" stroke="var(--es-gold)" strokeWidth="4" className="es-scan" />
          <Shadow cy={141} rx={66} />
        </>
      );
    case "account-suspended":
      return (
        <>
          <circle cx="120" cy="81" r="48" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" />
          <rect x="99" y="58" width="10" height="46" rx="4" fill="var(--es-blue)" />
          <rect x="131" y="58" width="10" height="46" rx="4" fill="var(--es-blue)" />
          <path d="M58 132h124" stroke="var(--es-ink)" strokeWidth="3" strokeLinecap="round" />
          <Shadow cy={141} rx={59} />
        </>
      );
    case "email-check":
      return (
        <>
          <path d="M43 71h92v58H43z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" />
          <path d="m44 75 45 33 45-33" fill="none" stroke="var(--es-blue)" strokeWidth="3" />
          <path d="M108 48h69v68h-69z" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.6" className="es-slide" />
          <path d="m121 69 22 16 22-16m-44 28h41" fill="none" stroke="var(--es-blue)" strokeWidth="2.7" />
          <CheckMark x={168} y={47} size={1.1} />
          <Shadow cy={141} rx={72} />
        </>
      );
    case "phone-otp":
      return (
        <>
          <Phone x={87} y={45} className="es-bob" w={54} h={91} />
          <path d="M145 44h52q8 0 8 8v24q0 8-8 8h-12l-10 10v-10h-30q-8 0-8-8V52q0-8 8-8z" fill="var(--es-gold-light)" stroke="var(--es-ink)" strokeWidth="2.4" className="es-pop" />
          {[158, 169, 180].map((cx) => <circle key={cx} cx={cx} cy="64" r="2.7" fill="var(--es-blue)" />)}
          <Shadow cy={142} rx={66} />
        </>
      );
    case "success":
      return (
        <>
          <Boxy x={87} y={68} w={66} h={55} className="es-jump" />
          <path d="m56 50 5-9m14 0-2-11m97 8 5-10m13 24 10-4M48 85l-10-3m146 20 11 2" stroke="var(--es-gold)" strokeWidth="4" strokeLinecap="round" className="es-confetti" />
          <circle cx="62" cy="76" r="4" fill="var(--es-blue)" className="es-confetti" />
          <circle cx="177" cy="62" r="4" fill="var(--es-gold)" className="es-confetti" />
          <Shadow cy={142} rx={57} />
        </>
      );
    case "404":
      return (
        <>
          <path d="M19 134h104m25 0h69" fill="none" stroke="var(--es-blue)" strokeWidth="3" strokeDasharray="7 8" className="es-dash" />
          <Van x={54} y={80} w={110} className="es-drive" />
          <Boxy x={164} y={60} w={43} h={36} className="es-sway" />
          <path d="M142 119v14" stroke="var(--es-danger)" strokeWidth="3" strokeLinecap="round" />
          <Shadow cy={143} rx={80} />
        </>
      );
    case "500":
      return (
        <>
          <Van x={61} y={81} w={117} />
          <path d="m114 91 24-23 17 2-16 25" fill="var(--es-gold-light)" stroke="var(--es-ink)" strokeWidth="2.5" strokeLinejoin="round" className="es-bob" />
          <path d="M105 67q-10-9 0-17m17 16q-8-10 1-19m15 20q-8-9 2-17" fill="none" stroke="var(--es-slate)" strokeWidth="3" strokeLinecap="round" className="es-steam" />
          <Shadow cy={141} rx={79} />
        </>
      );
    case "offline":
      return (
        <>
          <Courier x={76} y={55} className="es-bob" />
          <Phone x={141} y={79} w={35} h={57} />
          <path d="M176 53v8m12-13v13m12-18v18" stroke="var(--es-slate)" strokeWidth="3" strokeLinecap="round" className="es-signal" />
          <path d="m181 82 19 19m0-19-19 19" stroke="var(--es-gold)" strokeWidth="3" strokeLinecap="round" />
          <Shadow cy={143} rx={67} />
        </>
      );
    case "maintenance":
      return (
        <>
          <path d="m45 128 16-40 16 40zM87 128l15-40 16 40zM155 128l16-40 16 40z" fill="var(--es-gold)" stroke="var(--es-ink)" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M56 111h11m31 0h11m50 0h12" stroke="var(--es-white)" strokeWidth="4" />
          <g className="es-turn" transform="translate(121 38) rotate(-30)">
            <path d="M10 0a12 12 0 0 0 14 16L44 36l-9 9-20-20A12 12 0 0 0 0 11l8 7 8-8z" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.5" strokeLinejoin="round" />
          </g>
          <Shadow cy={142} rx={76} />
        </>
      );
    case "forbidden":
      return (
        <>
          <path d="M44 130h152M57 77v53m126-53v53" stroke="var(--es-ink)" strokeWidth="5" strokeLinecap="round" />
          <path d="M58 83h122v9H58zM58 105h122v9H58z" fill="var(--es-blue)" stroke="var(--es-ink)" strokeWidth="1.5" />
          <rect x="98" y="53" width="44" height="39" rx="8" fill="var(--es-gold-light)" stroke="var(--es-ink)" strokeWidth="2.5" />
          <path d="M107 53V43q0-13 13-13t13 13v10" fill="none" stroke="var(--es-ink)" strokeWidth="3.5" />
          <circle cx="120" cy="69" r="3" fill="var(--es-blue)" />
          <Shadow cy={141} rx={83} />
        </>
      );
    case "session-expired":
      return (
        <>
          <path d="M80 34h80m-80 95h80M88 36q0 23 32 40 32-17 32-40m-64 91q0-23 32-40 32 17 32 40" fill="var(--es-light)" stroke="var(--es-ink)" strokeWidth="2.7" strokeLinejoin="round" />
          <path d="m105 70 15 9 15-9m-30 34 15-9 15 9" fill="none" stroke="var(--es-blue)" strokeWidth="3" strokeLinejoin="round" />
          <circle cx="120" cy="84" r="4" fill="var(--es-gold)" className="es-drop" />
          <Shadow cy={141} rx={49} />
        </>
      );
    case "payment-failed":
      return (
        <>
          <g className="es-shake">
            <rect x="51" y="51" width="138" height="83" rx="11" fill="var(--es-blue)" stroke="var(--es-ink)" strokeWidth="2.8" />
            <path d="M54 72h132v18H54z" fill="var(--es-gold)" />
            <path d="m112 101 17 17m0-17-17 17" stroke="var(--es-white)" strokeWidth="4" strokeLinecap="round" />
          </g>
          <Shadow cy={141} rx={77} />
        </>
      );
    case "page-loader":
      return (
        <>
          <path d="M25 127h189" stroke="var(--es-blue)" strokeWidth="3" strokeDasharray="7 8" className="es-dash" />
          <g className="es-drive">
            <Van x={54} y={78} w={115} />
            <Boxy x={87} y={48} w={34} h={30} className="es-bob" />
          </g>
          <Shadow cy={140} rx={76} />
        </>
      );
    case "inline-loader":
      return (
        <>
          {[88, 120, 152].map((cx, index) => (
            <circle key={cx} cx={cx} cy="81" r="9" fill={index === 1 ? "var(--es-gold)" : "var(--es-blue)"} stroke="var(--es-ink)" strokeWidth="1.8" className={`es-dot es-dot-${index + 1}`} />
          ))}
          <Shadow cy={112} rx={51} />
        </>
      );
    case "skeletons":
      return (
        <>
          <rect x="44" y="36" width="152" height="89" rx="12" fill="var(--es-white)" stroke="var(--es-ink)" strokeWidth="2.5" />
          <rect x="58" y="51" width="42" height="8" rx="4" fill="var(--es-light)" className="es-shimmer" />
          <rect x="58" y="68" width="105" height="9" rx="4" fill="var(--es-light)" className="es-shimmer es-delay" />
          <rect x="58" y="86" width="80" height="8" rx="4" fill="var(--es-light)" className="es-shimmer es-delay-2" />
          <rect x="58" y="104" width="126" height="8" rx="4" fill="var(--es-light)" className="es-shimmer" />
          <Shadow cy={140} rx={79} />
        </>
      );
    case "pull-to-refresh":
      return (
        <>
          <path d="M46 72q74-45 148 0" fill="none" stroke="var(--es-blue)" strokeWidth="3" strokeDasharray="5 7" className="es-dash" />
          <Boxy x={88} y={54} w={64} h={52} className="es-refresh-drop" />
          <path d="M120 32v20m-7-8 7 8 7-8" fill="none" stroke="var(--es-gold)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <Shadow cy={141} rx={54} />
        </>
      );
    default:
      return null;
  }
}

/** A standalone, inline SVG scene. No image request or illustration dependency is used. */
export function EmptyStateIllustration({ variant, size = 240, className }: IllustrationProps) {
  const rawId = React.useId();
  const gradientId = `jms-es-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const height = Math.round((size * 2) / 3);

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-empty-illustration={variant}
      className={`empty-state-illustration ${className ?? ""}`.trim()}
      width={size}
      height={height}
      viewBox="0 0 240 160"
      role="presentation"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`${gradientId}-blue`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--es-blue)" />
          <stop offset="100%" stopColor="var(--es-light)" />
        </linearGradient>
      </defs>
      <circle cx="120" cy="77" r="58" fill={`url(#${gradientId}-blue)`} opacity=".1" />
      <Scene variant={variant} />
    </svg>
  );
}
