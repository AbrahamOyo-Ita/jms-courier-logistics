import type { Metadata } from "next";

import "@/app/marketing.css";
import { AuthFrame } from "@/components/auth/auth-frame";

export const metadata: Metadata = {
  // Sign-in and account set-up pages are never useful search results.
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

/**
 * Split-screen auth frame: brand photograph on the left (desktop), the form on the right.
 * On phones a compact header with the logo and a way back to the site replaces the photo.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthFrame>{children}</AuthFrame>;
}
