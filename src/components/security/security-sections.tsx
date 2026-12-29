import "server-only";

import Link from "next/link";
import { History, Laptop, Lock, MonitorSmartphone, ShieldCheck, Smartphone, Tablet } from "lucide-react";

import { cn } from "@/lib/utils";
import { authEventLabel } from "@/lib/security/auth-events";
import { describeUserAgent } from "@/lib/security/user-agent";
import { userDb } from "@/server/db";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingRegion, SkeletonList } from "@/components/ui/skeletons";
import { LocalTime } from "@/components/security/local-time";
import { RemoveFactorButton, SignOutOthersButton } from "@/components/security/security-buttons";
import { SectionCard } from "@/components/security/section-card";

/**
 * Server sections of /account/security. Each loads its own data inside a Suspense
 * boundary, so one slow or failing query never blanks the page.
 */

export type SecurityMode = "live" | "unavailable";

export function SectionSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion label={label}>
      <SkeletonList rows={3} />
    </LoadingRegion>
  );
}

function Unavailable({ what }: { what: string }) {
  return (
    <EmptyState
      icon={<Lock />}
      title={`${what} appear here once accounts are live`}
      description="This preview isn't connected to JMS accounts yet, so there is nothing real to show. Nothing here is sample data."
    />
  );
}

function LoadFailed({ what }: { what: string }) {
  return (
    <EmptyState
      tone="error"
      title={`We couldn't load your ${what}`}
      description="Refresh the page to try again. If it keeps happening, contact support."
    />
  );
}

/* ----------------------------------- Two-factor ---------------------------------- */

export async function TwoFactorSection({ mode, staff }: { mode: SecurityMode; staff: boolean }) {
  const setUpHref = "/account/security/two-factor";
  const intro = staff
    ? "Required for JMS staff. You'll enter a code from your authenticator app when you sign in."
    : "Add a second step at sign-in: a 6-digit code from an authenticator app on your phone.";

  if (mode === "unavailable") {
    return (
      <SectionCard
        id="two-factor"
        icon={<ShieldCheck />}
        title="Two-factor authentication"
        description={intro}
        action={
          <Button asChild size="sm" arrow>
            <Link href={setUpHref}>Set up</Link>
          </Button>
        }
      >
        <Unavailable what="Your authenticator apps" />
      </SectionCard>
    );
  }

  const supabase = await userDb();
  const { data, error } = await supabase.auth.mfa.listFactors();
  const factors = (data?.totp ?? []).filter((f) => f.status === "verified");

  return (
    <SectionCard
      id="two-factor"
      icon={<ShieldCheck />}
      title="Two-factor authentication"
      description={intro}
      action={
        factors.length === 0 && !error ? (
          <Button asChild size="sm" arrow>
            <Link href={setUpHref}>Set up</Link>
          </Button>
        ) : null
      }
    >
      {error ? (
        <LoadFailed what="two-factor settings" />
      ) : factors.length === 0 ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-dashed p-5">
          <Badge variant={staff ? "danger" : "warning"}>Off</Badge>
          <p className="text-sm text-muted-foreground">
            {staff
              ? "Set it up now to keep working in the admin portal."
              : "Two-factor authentication is off. Turning it on stops someone who learns your password from signing in."}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col divide-y rounded-2xl border">
          {factors.map((f) => (
            <li key={f.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <Smartphone className="size-5 shrink-0 text-blue-600 dark:text-blue-500" aria-hidden />
                <div className="min-w-0">
                  <p className="truncate font-medium">{f.friendly_name || "Authenticator app"}</p>
                  <p className="text-xs text-muted-foreground">
                    Added <LocalTime iso={f.created_at} />
                  </p>
                </div>
                <Badge variant="success">On</Badge>
              </div>
              {staff ? (
                <p className="text-xs text-muted-foreground sm:max-w-56 sm:text-right">
                  Required for staff. To replace a lost phone, ask a super admin.
                </p>
              ) : (
                <RemoveFactorButton factorId={f.id} name={f.friendly_name || "Authenticator app"} />
              )}
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

/* ------------------------------------ Sessions ----------------------------------- */

type SessionRow = {
  id: string;
  created_at: string;
  updated_at: string | null;
  user_agent: string | null;
  ip: string | null;
  aal: string | null;
};

const DEVICE_ICON = { mobile: Smartphone, tablet: Tablet, desktop: Laptop, unknown: MonitorSmartphone } as const;

export async function SessionsSection({ mode }: { mode: SecurityMode }) {
  const header = {
    id: "sessions",
    icon: <MonitorSmartphone />,
    title: "Where you're signed in",
    description: "Devices with an active JMS session. Sign out any you don't recognise and change your password.",
  };
  if (mode === "unavailable") {
    return (
      <SectionCard {...header} action={<SignOutOthersButton disabled />}>
        <Unavailable what="Your signed-in devices" />
      </SectionCard>
    );
  }

  const supabase = await userDb();
  const [{ data, error }, claims] = await Promise.all([supabase.rpc("my_sessions"), supabase.auth.getClaims()]);
  const currentId = (claims.data?.claims as { session_id?: string } | undefined)?.session_id ?? null;
  const sessions = ((data ?? []) as SessionRow[]).sort((a, b) =>
    a.id === currentId ? -1 : b.id === currentId ? 1 : 0,
  );
  const others = sessions.filter((s) => s.id !== currentId).length;

  return (
    <SectionCard {...header} action={<SignOutOthersButton disabled={Boolean(error) || others === 0} />}>
      {error ? (
        <LoadFailed what="sessions" />
      ) : sessions.length === 0 ? (
        <EmptyState title="No active sessions found" description="Sign out and in again if this looks wrong." />
      ) : (
        <ul className="flex flex-col divide-y rounded-2xl border">
          {sessions.map((s) => {
            const device = describeUserAgent(s.user_agent);
            const Icon = DEVICE_ICON[device.kind];
            const current = s.id === currentId;
            return (
              <li key={s.id} className="flex items-start gap-3 p-4">
                <span
                  aria-hidden
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    current ? "bg-blue-700 text-white" : "bg-muted text-muted-foreground",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {device.label}
                    {current ? <Badge variant="info">This device</Badge> : null}
                    {s.aal === "aal2" ? <Badge variant="success">2FA verified</Badge> : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {s.ip ? <span className="font-mono">{s.ip}</span> : "IP unknown"} · Last active{" "}
                    <LocalTime iso={s.updated_at ?? s.created_at} relative />
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

/* ------------------------------------ Activity ----------------------------------- */

type EventRow = { id: number; event: string; ip: string | null; user_agent: string | null; created_at: string };

const TONE_DOT = {
  neutral: "bg-slate-400",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
} as const;

export async function ActivitySection({ mode, userId }: { mode: SecurityMode; userId: string | null }) {
  const header = {
    id: "activity",
    icon: <History />,
    title: "Recent sign-in activity",
    description: "The last 20 security events on your account.",
  };
  if (mode === "unavailable" || !userId) {
    return (
      <SectionCard {...header}>
        <Unavailable what="Your sign-in events" />
      </SectionCard>
    );
  }

  const supabase = await userDb();
  const { data, error } = await supabase
    .from("auth_events")
    .select("id, event, ip, user_agent, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  const rows = (data ?? []) as EventRow[];

  return (
    <SectionCard {...header}>
      {error ? (
        <LoadFailed what="sign-in activity" />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<History />}
          title="No activity yet"
          description="Sign-ins and security changes will be listed here."
        />
      ) : (
        <ol className="flex flex-col">
          {rows.map((r) => {
            const { label, tone } = authEventLabel(r.event);
            return (
              <li key={r.id} className="flex gap-3 border-b border-dashed py-3 last:border-b-0">
                <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", TONE_DOT[tone])} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-xs text-muted-foreground">
                    <LocalTime iso={r.created_at} /> · {describeUserAgent(r.user_agent).label}
                    {r.ip ? (
                      <>
                        {" "}
                        · <span className="font-mono">{r.ip}</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </SectionCard>
  );
}
