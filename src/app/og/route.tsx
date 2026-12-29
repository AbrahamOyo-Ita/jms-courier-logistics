import { ImageResponse } from "next/og";

import { brand } from "@/lib/config/brand";

/** Per-page Open Graph card: /og?title=…&eyebrow=… (both clipped to sane lengths). */
export function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const title = (params.get("title") || brand.tagline).slice(0, 110);
  const eyebrow = (params.get("eyebrow") || "").slice(0, 40);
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
        <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: -2 }}>JMS</div>
        <div style={{ fontSize: 24, color: "#FFC21A" }}>Courier & Logistics</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {eyebrow ? (
          <div
            style={{ display: "flex", fontSize: 24, letterSpacing: 4, textTransform: "uppercase", color: "#FFC21A" }}
          >
            {eyebrow}
          </div>
        ) : null}
        <div
          style={{
            display: "flex",
            fontSize: title.length > 60 ? 60 : 72,
            fontWeight: 800,
            letterSpacing: -2,
            lineHeight: 1.05,
          }}
        >
          {title}
        </div>
      </div>
      <div style={{ display: "flex", fontSize: 24, color: "rgba(255,255,255,0.8)" }}>
        {brand.tagline} · Road · Air · Sea
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable" },
    },
  );
}
