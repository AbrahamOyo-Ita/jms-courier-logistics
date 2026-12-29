"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import {
  Bell,
  Check,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  Laptop,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { PORTALS, type PortalId, type Role } from "@/lib/auth/roles";
import { activeHref, mobileTabBar, navFor } from "@/lib/auth/navigation";
import { Logo } from "@/components/brand/logo";
import { NAV_ICONS } from "@/components/portal/nav-icons";
import { MobileTabBar } from "@/components/portal/mobile-tab-bar";
import { PortalSearch } from "@/components/portal/portal-search";
import { usePortalTheme, type ThemePreference } from "@/components/portal/portal-theme";
import { OfflineBanner } from "@/components/pwa/offline-banner";
import { usePwa } from "@/components/pwa/pwa-provider";
import { DevPersonaSwitcher } from "@/components/security/dev-persona-switcher";
import { ConfirmHost } from "@/components/ui/confirm-dialog";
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
  /** Unread notifications. A promise, so the page never waits for the count on the bell. */
  unread?: Promise<number>;
  devPreview?: boolean;
  children: React.ReactNode;
};

const COLLAPSE_KEY = "jms.portal.sidebarCollapsed";

function BellLink({ portal, unread }: { portal: PortalId; unread: number }) {
  return (
    <IconButton
      label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      className="size-10 border-border bg-canvas lg:size-11"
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
  );
}

function UnreadBell({ portal, unread }: { portal: PortalId; unread: Promise<number> }) {
  return <BellLink portal={portal} unread={React.use(unread)} />;
}

/** The bell works at once; its badge appears when the count arrives. */
export function NotificationBell({ portal, unread }: { portal: PortalId; unread?: Promise<number> }) {
  const plain = <BellLink portal={portal} unread={0} />;
  if (!unread) return plain;
  return (
    <React.Suspense fallback={plain}>
      <UnreadBell portal={portal} unread={unread} />
    </React.Suspense>
  );
}

export function AppShell({ portal, roles, portals, userName, unread, devPreview, children }: AppShellProps) {
  const pathname = usePathname();
  const [firstPath] = React.useState(pathname);
  const items = navFor(portal, roles);
  const tabBar = mobileTabBar(portal, roles);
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
    // Every motion animation in the portals honours prefers-reduced-motion.
    <MotionConfig reducedMotion="user">
      <div
        className="min-h-svh bg-canvas text-foreground [--install-offset:104px] md:[--install-offset:0px]"
        data-portal={portal}
        data-standalone={standalone || undefined}
      >
        {/* Desktop sidebar */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-30 hidden flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-300 ease-out-soft md:flex",
            collapsed ? "w-[76px]" : "w-64",
          )}
          aria-label={`${PORTALS[portal].label} navigation`}
        >
          <div className={cn("flex h-20 items-center gap-2 px-6", collapsed && "justify-center px-0")}>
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
          <nav className="no-scrollbar flex-1 overflow-y-auto py-5 pl-3">
            <ul className="flex flex-col gap-1">
              {items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const isActive = item.href === active;
                const link = (
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "relative flex h-11 items-center gap-3 px-3.5 text-sm transition-colors focus-visible:-outline-offset-2",
                      isActive
                        ? "rail-tab rounded-l-[22px] font-bold text-blue-700 dark:text-white"
                        : "mr-3 rounded-[22px] font-medium text-slate-600 hover:bg-canvas/70 hover:text-foreground dark:text-muted-foreground",
                      collapsed && (isActive ? "justify-center pr-3 pl-0" : "justify-center px-0"),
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
          <div className={cn("flex flex-col gap-1 p-3", collapsed && "items-center")}>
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
          <header className="sticky top-0 z-20 border-b bg-canvas/90 pt-safe backdrop-blur-lg">
            {devPreview ? (
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-gold-100 px-4 py-1 text-center text-xs font-medium text-[#6b3f00]">
                <span>Dev preview (local only). Viewing as:</span>
                <DevPersonaSwitcher />
              </div>
            ) : null}
            <div className="flex h-16 items-center gap-2 px-4 md:h-20 md:gap-2.5 md:px-6">
              <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold md:text-xl">{title}</h1>
              <div className="md:hidden">
                <PortalSwitcher current={portal} portals={portals} userName={userName} compact />
              </div>
              <PortalSearch items={items} />
              <ThemeMenu />
              <NotificationBell portal={portal} unread={unread} />
            </div>
            <OfflineBanner />
          </header>

          <main id="main" className="flex-1 px-4 pt-4 pb-[calc(112px+var(--safe-bottom))] md:px-6 md:pt-6 md:pb-10">
            {/* The new page shows at once: no exit animation to wait for, and none on first load. */}
            <motion.div
              key={pathname}
              initial={pathname === firstPath ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.12, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </main>
        </div>

        <MobileTabBar {...tabBar} active={active} />
      </div>
      <ConfirmHost />
    </MotionConfig>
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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex items-center gap-3 rounded-xl text-left outline-none hover:bg-sidebar-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/40",
          compact ? "h-9 px-2 text-sm font-medium" : "w-full p-2",
        )}
      >
        {compact && !multi ? (
          <span
            aria-hidden
            className="grid size-7 place-items-center rounded-full bg-blue-700 text-[11px] font-bold text-white"
          >
            {initials}
          </span>
        ) : null}
        {compact && !multi ? (
          <span className="sr-only">Account menu</span>
        ) : compact ? (
          <>
            {PORTALS[current].label}
            <span className="sr-only">: switch portal or open account</span>
            <ChevronsUpDown className="size-4 text-muted-foreground" aria-hidden />
          </>
        ) : (
          <>
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-700 text-xs font-bold text-white"
            >
              {initials}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{userName ?? "Signed in"}</span>
              <span className="truncate text-xs text-muted-foreground">{PORTALS[current].label}</span>
            </span>
            <span className="sr-only">{multi ? ": switch portal or open account" : ": open account menu"}</span>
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
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account/security">
            <ShieldCheck className="size-4" aria-hidden /> Account &amp; security
          </Link>
        </DropdownMenuItem>
        {/* A form POST, so sign-out can't be triggered by a prefetch or a crafted link. */}
        <form action="/auth/sign-out" method="post">
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </DropdownMenuItem>
        </form>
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
        <IconButton label="Appearance" className="size-10 border-border bg-canvas lg:size-11">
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
