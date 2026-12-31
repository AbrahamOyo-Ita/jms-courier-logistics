import type { Metadata, Viewport } from "next";

import "./globals.css";
import { fontVariables } from "./fonts";
import { brand, siteUrl } from "@/lib/config/brand";
import { EARLY_INPUT } from "@/lib/forms/early-input";
import { splashStartupImages } from "@/lib/pwa/splash";
import { AppProviders } from "@/components/providers/app-providers";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${brand.name} | ${brand.tagline}`,
    template: `%s | ${brand.shortName}`,
  },
  description:
    "Global logistics by road, air and sea. Door-to-door delivery across Nigeria and around the world. Book, pay and track every shipment online.",
  applicationName: brand.name,
  manifest: "/manifest.webmanifest",
  formatDetection: { telephone: false },
  appleWebApp: {
    capable: true,
    title: brand.shortName,
    statusBarStyle: "default",
    startupImage: splashStartupImages(),
  },
  icons: {
    icon: [{ url: "/icon.png", type: "image/png", sizes: "64x64" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  other: {
    // Older Android Chrome / iOS < 16.4 still look for these.
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: brand.colours.theme },
    { media: "(prefers-color-scheme: dark)", color: "#06122E" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en-NG"
      className={fontVariables}
      suppressHydrationWarning
    >
      <body className="min-h-svh">
        <script dangerouslySetInnerHTML={{ __html: EARLY_INPUT }} />
        <a
          href="#main"
          className="sr-only z-[100] rounded-full bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
