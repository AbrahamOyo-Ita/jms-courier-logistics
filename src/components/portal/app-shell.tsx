"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Check, ChevronsLeft, ChevronsRight, ChevronsUpDown, Laptop, Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";
import { PORTALS, type PortalId, type Role } from "@/lib/auth/roles";
import { activeHref, mobileTabsFor, navFor } from "@/lib/auth/navigation";
import { Logo } from "@/components/brand/logo";
import { NAV_ICONS } from "@/components/portal/nav-icons";
import { usePortalTheme, type ThemePreference } from "@/components/portal/portal-theme";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { usePwa } from "@/components/pwa/pwa-provider";
import { IconButton } from "@/components/ui/icon-button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type AppShellProps = {
  portal: PortalId;
  roles: Role[];
  portals: PortalId[];
  userName: string | null;
  /** Unread notifications (Phase 4 supplies the real count). */
  unread?: number;
  devPreview?: boolean;
  children: React.ReactNode;
};

const COLLAPSE_KEY = "jms.portal.sidebarCollapsed";

export function AppShell({ portal, roles, portals, userName, unread = 0, devPreview, children }: AppShellProps) {
  const pathname = usePathname();
  const items = navFor(portal, roles);
  const tabs = mobileTabsFor(portal, roles);
  const active = activeHref(pathname, items);
  const title = items.find((i) => i.href === active)?.label ?? PORTALS[portal].label;
  const { standalone } = usePwa();

  const [collapsed, setCollapsed] = React.useState(false);
  React.useEffect(() => setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1"), []);
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });

  return (
    <div
      className="min-h-svh bg-background text-foreground [--install-offset:76px] md:[--install-offset:0px]"
      data-portal={portal}
      data-standalone={standalone || undefined}
    >
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r bg-sidebar text-sidebar-foreground transition-[width] duration-300 ease-out-soft md:flex",
          collapsed ? "w-[76px]" : "w-64",
        )}
        aria-label={`${PORTALS[portal].label} navigation`}
      >
        <div className={cn("flex h-16 items-center gap-2 px-4", collapsed && "justify-center px-0")}>
          <Link href={PORTALS[portal].basePath} className="rounded-lg">
            {collapsed ? (
              <span className="grid size-10 place-items-center rounded-xl bg-blue-700 font-display text-sm font-extrabold text-white">
                {"JMS"}
              </span>
            ) : (
              <>
                <Logo className="h-8 dark:hidden" />
                <Logo tone="white" className="hidden h-8 dark:block" />
              </>
            )}
          </Link>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-2">
          <ul className="flex flex-col gap-1">
            {items.map((item) => {
              const Icon = NAV_ICONS[item.icon];
              const isActive = item.href === active;
              const link = (
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                    collapsed && "justify-center px-0",
                  )}
                >
                  <Icon className="size-5 shrink-0" aria-hidden />
                  <span className={cn(collapsed && "sr-only")}>{item.label}</span>
                </Link>
              );
              return (
                <li key={item.href}>
                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{link}</TooltipTrigger>
                      <TooltipContent side="right">{item.label}</TooltipContent>
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <div className={cn("flex flex-col gap-2 border-t p-3", collapsed && "items-center")}>
          {!collapsed ? <PortalSwitcher current={portal} portals={portals} userName={userName} /> : null}
          <IconButton
            label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            variant="ghost"
            size="sm"
            onClick={toggleCollapsed}
            className={cn(!collapsed && "self-end")}
          >
            {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
          </IconButton>
        </div>
      </aside>

      <div
        className={cn(
          "flex min-h-svh flex-col transition-[padding] duration-300 ease-out-soft",
          collapsed ? "md:pl-[76px]" : "md:pl-64",
        )}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b bg-background/85 pt-safe backdrop-blur-lg">
          {devPreview ? (
            <p className="bg-gold-100 px-4 py-1 text-center text-xs font-medium text-[#6b3f00]">
              Dev preview: sign-in and role checks arrive in Phase 2. All portals are visible locally only.
            </p>
          ) : null}
          <div className="flex h-14 items-center gap-2 px-4 md:h-16 md:px-6">
            <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold md:text-xl">{title}</h1>
            <div className="md:hidden">
              <PortalSwitcher current={portal} portals={portals} userName={userName} compact />
            </div>
            <ThemeMenu />
            <IconButton
              label={unread ? `Notifications, ${unread} unread` : "Notifications"}
              variant="ghost"
              size="sm"
              asChild
            >
              <Link href={`${PORTALS[portal].basePath}/notifications`} className="relative">
                <Bell />
                {unread > 0 ? (
                  <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] leading-4 font-bold text-white">
                    {unread > 99 ? "99+" : unread}
                  </span>
                ) : null}
              </Link>
            </IconButton>
          </div>
          <OfflineBanner />
        </header>

        <main id="main" className="flex-1 px-4 pt-4 pb-[calc(88px+var(--safe-bottom))] md:px-6 md:pt-6 md:pb-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/92 pb-safe backdrop-blur-lg md:hidden"
      >
        <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((tab) => {
            const Icon = NAV_ICONS[tab.icon];
            const isActive = tab.href === active;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                    isActive ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="tab-indicator"
                      className="absolute top-0 h-0.5 w-10 rounded-full bg-primary"
                    />
                  ) : null}
                  <span
                    className={cn(
                      "grid h-8 w-14 place-items-center rounded-full transition-colors",
                      isActive && "bg-accent",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function PortalSwitcher({
  current,
  portals,
  userName,
  compact,
}: {
  current: PortalId;
  portals: PortalId[];
  userName: string | null;
  compact?: boolean;
}) {
  const multi = portals.length > 1;
  const initials = (userName ?? "JMS")
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (!multi && compact) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex items-center gap-3 rounded-xl text-left outline-none hover:bg-sidebar-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/40",
          compact ? "h-9 px-2 text-sm font-medium" : "w-full p-2",
        )}
        aria-label={multi ? `Switch portal. Current: ${PORTALS[current].label}` : "Account"}
      >
        {compact ? (
          <>
            {PORTALS[current].label}
            <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
          </>
        ) : (
          <>
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-700 text-xs font-bold text-white">
              {initials}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{userName ?? "Signed in"}</span>
              <span className="truncate text-xs text-muted-foreground">{PORTALS[current].label}</span>
            </span>
            {multi ? <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden /> : null}
          </>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? "end" : "start"} side={compact ? "bottom" : "top"} className="w-64">
        <DropdownMenuLabel>Switch portal</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {portals.map((p) => (
          <DropdownMenuItem key={p} asChild>
            <Link href={PORTALS[p].basePath} className="flex items-start gap-2">
              <Check className={cn("mt-0.5 size-4", p === current ? "opacity-100" : "opacity-0")} aria-hidden />
              <span className="flex flex-col">
                <span className="font-medium">{PORTALS[p].label}</span>
                <span className="text-xs text-muted-foreground">{PORTALS[p].description}</span>
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
        {portals.length === 1 ? (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">
            <Badge variant="secondary">1 portal</Badge> You have access to one portal.
          </p>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Match device", icon: Laptop },
];

function ThemeMenu() {
  const { preference, resolved, setPreference } = usePortalTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label="Appearance" variant="ghost" size="sm">
          {resolved === "dark" ? <Moon /> : <Sun />}
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={preference} onValueChange={(v) => setPreference(v as ThemePreference)}>
          {THEME_OPTIONS.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>
              <o.icon className="size-4" aria-hidden /> {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
