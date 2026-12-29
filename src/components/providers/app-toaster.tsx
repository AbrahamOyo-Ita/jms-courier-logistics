"use client";

import { useHtmlDark } from "@/components/providers/html-dark";
import { Toaster } from "@/components/ui/sonner";

/** Loaded right after hydration (toasts raised before it mounts would be lost). */
export default function AppToaster() {
  const dark = useHtmlDark();
  return <Toaster dark={dark} />;
}
