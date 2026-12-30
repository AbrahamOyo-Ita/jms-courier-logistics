"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";
import { AuthPhotoPanel } from "@/components/auth/auth-photo-panel";

/** The onboarding form needs more width than the compact sign-in form. */
export function AuthFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const wide = path === "/onboarding" || path.startsWith("/signup/business");
  return (
    <div
      className={cn(
        "min-h-svh bg-white pt-[var(--safe-top,0px)]",
        wide
          ? "xl:grid xl:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]"
          : "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]",
      )}
    >
      <AuthPhotoPanel wide={wide} />
      <div
        className={cn(
          "flex min-h-svh min-w-0 flex-col bg-white",
          wide && "mx-auto max-w-[900px] xl:mx-0 xl:max-w-none",
        )}
      >
        <header
          className={cn("flex items-center justify-between gap-3 px-5 pt-5 sm:px-8", wide ? "xl:hidden" : "lg:hidden")}
        >
          <Link href="/" className="rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20">
            <Logo className="h-9" priority />
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-100 px-3.5 text-sm font-medium text-slate-600 transition-colors outline-none hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-4 focus-visible:ring-blue-500/20"
          >
            <ArrowLeft className="size-4" aria-hidden />
            <span>Back to site</span>
          </Link>
        </header>
        <main
          id="main"
          className={cn(
            "flex flex-1 flex-col justify-center px-5 py-9 sm:px-10 lg:py-12",
            wide ? "xl:px-12" : "lg:px-12 xl:px-16",
          )}
        >
          {children}
        </main>
        <footer className="flex flex-col gap-2 border-t border-slate-100 px-5 py-5 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-10">
          <p>
            © {new Date().getFullYear()} {brand.name}
          </p>
          <nav aria-label="Legal and help" className="flex flex-wrap gap-x-4 gap-y-1">
            <Link href="/legal/terms" className="hover:text-slate-900 transition-colors">
              Terms
            </Link>
            <Link href="/legal/privacy" className="hover:text-slate-900 transition-colors">
              Privacy
            </Link>
            <Link href="/support" className="hover:text-slate-900 transition-colors">
              Help centre
            </Link>
            <Link href="/contact" className="hover:text-slate-900 transition-colors">
              Contact
            </Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
