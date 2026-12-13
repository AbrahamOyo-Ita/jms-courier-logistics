import type { MetadataRoute } from "next";

import { brand } from "@/lib/config/brand";

/** Served at /manifest.webmanifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: brand.name,
    short_name: brand.shortName,
    description: `${brand.tagline} Send, track and manage deliveries locally, across Nigeria and internationally.`,
    start_url: "/app?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait",
    theme_color: brand.colours.theme,
    background_color: brand.colours.background,
    lang: "en-NG",
    dir: "ltr",
    categories: ["business", "productivity", "shopping", "utilities"],
    prefer_related_applications: false,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Track parcel",
        short_name: "Track",
        description: "Track a parcel by its JMS tracking ID",
        url: "/track?source=shortcut",
        icons: [{ src: "/icons/shortcut-track.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Send a package",
        short_name: "Send",
        description: "Get a quote and book a delivery",
        url: "/app/ship/new?source=shortcut",
        icons: [{ src: "/icons/shortcut-send.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Rider jobs",
        short_name: "Jobs",
        description: "Open your delivery jobs",
        url: "/rider?source=shortcut",
        icons: [{ src: "/icons/shortcut-rider.png", sizes: "96x96", type: "image/png" }],
      },
    ],
    share_target: {
      action: "/app/share",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "images", accept: ["image/*"] }],
      },
    },
  };
}
