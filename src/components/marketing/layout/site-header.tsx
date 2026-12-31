"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PackageSearch, Search } from "lucide-react";

import { useWords } from "@/components/marketing/words";
import { cn } from "@/lib/utils";
import { PRIMARY_CTA, type SocialLink } from "@/lib/marketing/site-map";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { DesktopNav } from "./mega-menu";
import { SocialIcons } from "./social-icons";

// Loaded on first use only: keeps cmdk and the sheet out of the initial bundle.
const SearchPalette = dynamic(() => import("./search-palette").then((m) => m.SearchPalette), { ssr: false });
const loadMenu = () => import("./mobile-menu").then((m) => m.MobileMenu);
const MobileMenu = dynamic(loadMenu, { ssr: false });

/** How far the page moves before the bar turns white, in pixels. */
const SCROLL_THRESHOLD = 24;

/**
 * Marks the page as scrolled on <html>. Every colour in the header follows that mark in CSS
 * (the `scrolled:` variant), so nothing has to render again. It also runs as a plain script
 * in the page, because on a slow phone people scroll well before React is ready.
 */
const MARK_SCROLLED = `(function(){var d=document.documentElement,m=function(){d.toggleAttribute("data-scrolled",window.scrollY>${SCROLL_THRESHOLD})};m();["scroll","resize","pageshow"].forEach(function(e){window.addEventListener(e,m,{passive:true})})})()`;

function useScrolledMark() {
  React.useEffect(() => {
    const mark = () => document.documentElement.toggleAttribute("data-scrolled", window.scrollY > SCROLL_THRESHOLD);
    mark();
    // Not only `scroll`: turning a phone or resizing the window moves the page as well.
    const on = ["scroll", "resize", "pageshow"] as const;
    for (const type of on) window.addEventListener(type, mark, { passive: true });
    return () => {
      for (const type of on) window.removeEventListener(type, mark);
      document.documentElement.removeAttribute("data-scrolled");
    };
  }, []);
}

/** Marketing header: a floating bar of dark glass over the hero, white as soon as the page moves. */
export function SiteHeader({ socials }: { socials: SocialLink[] }) {
  const pathname = usePathname() ?? "/";
  useScrolledMark();
  const t = useWords();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [searchLoaded, setSearchLoaded] = React.useState(false);
  const [menuLoaded, setMenuLoaded] = React.useState(false);

  // Fetched while nothing else is happening, so the menu opens on the first press.
  React.useEffect(() => {
    if (!window.matchMedia("(max-width: 1279px)").matches) return;
    const timer = setTimeout(() => void loadMenu(), 1500);
    return () => clearTimeout(timer);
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

  const iconBtn =
    "grid size-11 place-items-center rounded-full text-white transition-colors outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/70 scrolled:text-slate-900 scrolled:hover:bg-slate-100 scrolled:focus-visible:ring-blue-500";

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: MARK_SCROLLED }} />
      <header className="fixed inset-x-0 top-0 z-40 px-3 pt-[calc(var(--safe-top)+10px)] md:px-4">
        <div className="mx-auto flex h-16 max-w-[1720px] items-center justify-between gap-3 rounded-[22px] border border-white/15 bg-navy-950/45 px-3 backdrop-blur-md transition-[background-color,box-shadow,border-color] duration-200 md:h-[72px] md:px-5 scrolled:border-slate-100 scrolled:bg-white scrolled:shadow-soft scrolled:backdrop-blur-none">
          <Link
            href="/"
            aria-label="JMS Courier & Logistics, home"
            className="shrink-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {/* Both are loaded, so the swap on scroll never shows white on white. */}
            <span className="relative block">
              <Logo tone="white" priority className="h-11 transition-opacity duration-200 md:h-12 scrolled:opacity-0" />
              <span
                aria-hidden
                className="absolute inset-0 opacity-0 transition-opacity duration-200 scrolled:opacity-100"
              >
                <Logo tone="colour" className="h-11 md:h-12" />
              </span>
            </span>
          </Link>

          <DesktopNav pathname={pathname} />

          <div className="flex items-center gap-1">
            <SocialIcons
              links={socials}
              className="hidden 2xl:flex"
              itemClassName="text-white/80 hover:bg-white/10 hover:text-white scrolled:text-slate-600 scrolled:hover:bg-slate-100 scrolled:hover:text-slate-900"
            />
            <button
              type="button"
              onClick={openSearch}
              className={cn(iconBtn, "hidden md:grid")}
              aria-label="Search (Ctrl K)"
            >
              <Search aria-hidden className="size-5" />
            </button>
            <Link
              href="/login"
              className="hidden h-11 items-center rounded-full px-4 text-sm font-semibold text-white transition-colors outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/70 lg:inline-flex scrolled:text-slate-900 scrolled:hover:bg-slate-100 scrolled:focus-visible:ring-blue-500"
            >
              Log in
            </Link>
            <Button asChild variant="gold" arrow className="hidden sm:inline-flex">
              <Link href={PRIMARY_CTA.href}>{t(PRIMARY_CTA.label)}</Link>
            </Button>
            <Link href="/track" className={cn(iconBtn, "sm:hidden")} aria-label="Track a parcel">
              <PackageSearch aria-hidden className="size-5" />
            </Link>
            <button
              type="button"
              onClick={openMenu}
              onPointerEnter={() => void loadMenu()}
              className={cn(iconBtn, "group/burger xl:hidden")}
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
            >
              {/* Speed lines, like the ones on the logo. */}
              <span
                aria-hidden
                className="flex w-6 flex-col items-end gap-[5px] *:h-[2.5px] *:rounded-full *:bg-current *:transition-[width] *:duration-300"
              >
                <span className="w-6" />
                <span className="w-3.5 group-hover/burger:w-6" />
                <span className="w-[19px] group-hover/burger:w-6" />
              </span>
            </button>
          </div>
        </div>
      </header>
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
