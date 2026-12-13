import { ImageResponse } from "next/og";

import { brand } from "@/lib/config/brand";

export const alt = `${brand.name}: ${brand.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Text-only social card: the real logo file will replace the wordmark once supplied. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "linear-gradient(135deg, #06122E 0%, #0A1A3F 55%, #1B3FA0 100%)",
        color: "white",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: -2, color: "white" }}>JMS</div>
        <div style={{ fontSize: 26, color: "#FFC21A" }}>Courier & Logistics</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05 }}>{brand.tagline}</div>
        <div style={{ fontSize: 32, color: "rgba(255,255,255,0.8)" }}>{brand.lines.reach}</div>
      </div>
      <div style={{ display: "flex", gap: 16, fontSize: 24, color: "#FFC21A" }}>
        Local · Nationwide · International — Calabar, Nigeria
      </div>
    </div>,
    size,
  );
}
