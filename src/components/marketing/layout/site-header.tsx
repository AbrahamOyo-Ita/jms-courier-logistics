"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, PackageSearch, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import { PRIMARY_CTA, type SocialLink } from "@/lib/marketing/site-map";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { DesktopNav } from "./mega-menu";
import { SocialIcons } from "./social-icons";

// Loaded on first use only: keeps cmdk and the sheet out of the initial bundle.
const SearchPalette = dynamic(() => import("./search-palette").then((m) => m.SearchPalette), { ssr: false });
const MobileMenu = dynamic(() => import("./mobile-menu").then((m) => m.MobileMenu), { ssr: false });

/**
 * Every marketing page opens with a full-bleed photo hero (home: HeroSlideshow, others:
 * PageHero), so the header always starts transparent over it.
 */
const SCROLL_THRESHOLD = 80;

/**
 * Marketing header. On hero pages it floats inside the inset hero with a glass pill;
 * elsewhere it is a white bar. After 80px of scroll it becomes a blurred floating bar.
 */
export function SiteHeader({ socials }: { socials: SocialLink[] }) {
  const pathname = usePathname() ?? "/";
  const overlay = true;
  const [scrolled, setScrolled] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [searchLoaded, setSearchLoaded] = React.useState(false);
  const [menuLoaded, setMenuLoaded] = React.useState(false);

  React.useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > SCROLL_THRESHOLD);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // ⌘K must work before the palette chunk has loaded.
  React.useEffect(() => {
    if (searchLoaded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchLoaded(true);
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchLoaded]);

  const openSearch = () => {
    setSearchLoaded(true);
    setSearchOpen(true);
  };
  const openMenu = () => {
    setMenuLoaded(true);
    setMenuOpen(true);
  };

  const tone: "dark" | "light" = overlay && !scrolled ? "dark" : "light";
  // Home on phones: the hero is light, so the header is always the white floating pill
  // with three icons (search, track, menu). Tablet, desktop and other pages: unchanged.
  const homePill = pathname === "/";
  const dark = tone === "dark";
  const iconBtn = cn(
    "grid size-11 place-items-center rounded-full transition-colors outline-none focus-visible:ring-2",
    dark
      ? "text-white hover:bg-white/10 focus-visible:ring-white/70"
      : "text-slate-900 hover:bg-slate-100 focus-visible:ring-blue-500",
    homePill && "max-md:text-blue-700 max-md:hover:bg-blue-50 max-md:focus-visible:ring-blue-500",
  );

  return (
    <>
      <header
        data-tone={tone}
        className={cn(
          "fixed inset-x-0 top-0 z-40 px-3 transition-[padding] duration-300 md:px-4",
          overlay && !scrolled
            ? "pt-[calc(var(--safe-top)+12px)] md:pt-[calc(var(--safe-top)+16px)]"
            : "pt-[calc(var(--safe-top)+8px)]",
        )}
      >
        <div
          className={cn(
            "mx-auto flex h-16 max-w-[1720px] items-center justify-between gap-3 rounded-[22px] px-3 transition-[background-color,box-shadow,border-color] duration-300 md:h-[72px] md:px-5",
            dark
              ? "border border-transparent"
              : "border border-slate-100 bg-white/85 shadow-soft backdrop-blur-xl supports-[backdrop-filter]:bg-white/75",
            !overlay && !scrolled && "bg-white shadow-none backdrop-blur-none",
            homePill &&
              "max-md:h-[60px] max-md:rounded-[22px] max-md:border-blue-500/20 max-md:bg-white/80 max-md:pr-1.5 max-md:shadow-[0_12px_30px_-16px_rgba(6,18,46,0.35)] max-md:backdrop-blur-xl",
          )}
        >
          <Link
            href="/"
            aria-label="JMS Courier & Logistics, home"
            className="shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {homePill && dark ? (
              <>
                <Logo tone="colour" priority className="h-10 md:hidden" />
                <Logo tone="white" priority className="h-11 max-md:hidden md:h-12" />
              </>
            ) : (
              <Logo tone={dark ? "white" : "colour"} priority className="h-11 md:h-12" />
            )}
          </Link>

          <DesktopNav tone={tone} pathname={pathname} />

          <div className="flex items-center gap-1">
            <SocialIcons
              links={socials}
              className="hidden 2xl:flex"
              itemClassName={
                dark
                  ? "text-white/80 hover:bg-white/10 hover:text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }
            />
            <button
              type="button"
              onClick={openSearch}
              className={cn(iconBtn, homePill ? "max-md:size-10" : "hidden md:grid")}
              aria-label="Search (Ctrl K)"
            >
              <Search aria-hidden className="size-5" />
            </button>
            <Link
              href="/login"
              className={cn(
                "hidden h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 lg:inline-flex",
                dark
                  ? "text-white hover:bg-white/10 focus-visible:ring-white/70"
                  : "text-slate-900 hover:bg-slate-100 focus-visible:ring-blue-500",
              )}
            >
              Log in
            </Link>
            <Button
              asChild
              variant={dark ? "white" : "primary"}
              arrow
              className={cn("hidden sm:inline-flex", homePill && "max-md:hidden")}
            >
              <Link href={PRIMARY_CTA.href}>{PRIMARY_CTA.label}</Link>
            </Button>
            <Link
              href="/track"
              className={cn(iconBtn, homePill ? "max-md:size-10 md:hidden" : "sm:hidden")}
              aria-label="Track a parcel"
            >
              <PackageSearch aria-hidden className="size-5" />
            </Link>
            <button
              type="button"
              onClick={openMenu}
              className={cn(iconBtn, "xl:hidden", homePill && "max-md:size-10")}
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
            >
              <Menu aria-hidden className="size-6" />
            </button>
          </div>
        </div>
      </header>
      {overlay ? null : (
        <div aria-hidden className="h-[calc(var(--safe-top)+80px)] md:h-[calc(var(--safe-top)+88px)]" />
      )}
      {searchLoaded ? <SearchPalette open={searchOpen} onOpenChange={setSearchOpen} /> : null}
      {menuLoaded ? (
        <MobileMenu
          open={menuOpen}
          onOpenChange={setMenuOpen}
          onSearch={openSearch}
          socials={socials}
          pathname={pathname}
        />
      ) : null}
    </>
  );
}
