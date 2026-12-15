import type { Metadata } from "next";
import { Suspense } from "react";
import { MailPlus, ShieldCheck, Users } from "lucide-react";

import { STAFF_ROLES, type StaffRole } from "@/lib/auth/roles";
import { inviteStatus, STAFF_ROLE_INFO } from "@/lib/staff/schema";
import { COUNTRIES } from "@/lib/network/seed";
import type { Office } from "@/lib/network/types";
import { getOffices } from "@/server/network/repository";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { LocalTime } from "@/components/security/local-time";
import { SectionCard } from "@/components/security/section-card";
import { SectionSkeleton } from "@/components/security/security-sections";
import { StaffInviteForm } from "@/components/admin/staff-invite-form";
import { RemoveRoleButton, RevokeInviteButton } from "@/components/admin/staff-actions";

export const metadata: Metadata = { title: "Staff & roles" };

const scopeLabel = (offices: Office[], country: string | null, office: string | null) =>
  [
    country ? (COUNTRIES.find((c) => c.code === country)?.name ?? country) : null,
    office ? (offices.find((o) => o.id === office)?.name ?? office) : null,
  ]
    .filter(Boolean)
    .join(" · ") || "All countries";

const roleLabel = (r: string) => STAFF_ROLE_INFO[r as StaffRole]?.label ?? r;

export default async function StaffPage() {
  const session = await requireStaffPage(["super_admin"]);
  const live = adminConfigured() && session.kind === "user";
  const offices = await getOffices();

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-2xl font-bold tracking-tight md:text-3xl">Staff and roles</h2>
        <p className="text-muted-foreground">
          JMS staff accounts are invite-only. Every invite, revocation and role change is written to the audit log.
        </p>
      </div>

      <SectionCard
        id="invite"
        icon={<MailPlus />}
        title="Invite a staff member"
        description="They receive an email link to set a password, then must turn on two-factor authentication before using the admin portal."
      >
        <StaffInviteForm
          countries={COUNTRIES.map((c) => ({ value: c.code, label: c.name }))}
          offices={offices.map((o) => ({ value: o.id, label: o.name }))}
        />
      </SectionCard>

      <Suspense fallback={<SectionSkeleton label="Loading invites" />}>
        <InvitesSection live={live} />
      </Suspense>
      <Suspense fallback={<SectionSkeleton label="Loading staff" />}>
        <StaffSection live={live} actorId={session.user.id} />
      </Suspense>
    </div>
  );
}

function NotLive({ what }: { what: string }) {
  return (
    <EmptyState
      title={`No ${what} to show`}
      description="This preview isn't connected to the JMS database, so the list fills once accounts are live. Nothing here is sample data."
    />
  );
}

type InviteRow = {
  id: string;
  email: string;
  roles: string[];
  country_code: string | null;
  office_id: string | null;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  user_id: string | null;
  created_at: string;
};

async function InvitesSection({ live }: { live: boolean }) {
  const offices = await getOffices();
  const header = {
    id: "invites",
    icon: <MailPlus />,
    title: "Open invites",
    description: "Invites waiting to be accepted. Links expire after 7 days.",
  };
  if (!live) {
    return (
      <SectionCard {...header}>
        <NotLive what="invites" />
      </SectionCard>
    );
  }
  const { data, error } = await adminDb()
    .from("staff_invites")
    .select("id, email, roles, country_code, office_id, expires_at, accepted_at, revoked_at, user_id, created_at")
    .is("revoked_at", null)
    .is("accepted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = (data ?? []) as InviteRow[];
  return (
    <SectionCard {...header}>
      {error ? (
        <EmptyState tone="error" title="We couldn't load invites" description="Refresh the page to try again." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<MailPlus />}
          title="No open invites"
          description="Invites you send appear here until they're accepted or revoked."
        />
      ) : (
        <ul className="flex flex-col divide-y rounded-2xl border">
          {rows.map((i) => {
            const status = inviteStatus(i);
            return (
              <li key={i.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="truncate font-medium">{i.email}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {i.roles.map((r) => (
                      <Badge key={r} variant="info">
                        {roleLabel(r)}
                      </Badge>
                    ))}
                    <Badge variant="outline">{scopeLabel(offices, i.country_code, i.office_id)}</Badge>
                    <Badge
                      variant={status === "expired" ? "danger" : status === "account_created" ? "success" : "warning"}
                    >
                      {status === "expired" ? "Expired" : status === "account_created" ? "Account created" : "Pending"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Sent <LocalTime iso={i.created_at} /> · Expires <LocalTime iso={i.expires_at} />
                  </p>
                </div>
                <RevokeInviteButton inviteId={i.id} email={i.email} />
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

type RoleRow = {
  id: string;
  user_id: string;
  role: string;
  country_code: string | null;
  office_id: string | null;
  created_at: string;
};

async function StaffSection({ live, actorId }: { live: boolean; actorId: string }) {
  const offices = await getOffices();
  const header = {
    id: "staff",
    icon: <Users />,
    title: "Current staff",
    description: "Everyone with a JMS staff role, and the scope of each role.",
  };
  if (!live) {
    return (
      <SectionCard {...header}>
        <NotLive what="staff" />
      </SectionCard>
    );
  }
  const db = adminDb();
  const { data, error } = await db
    .from("user_roles")
    .select("id, user_id, role, country_code, office_id, created_at")
    .in("role", [...STAFF_ROLES])
    .order("created_at", { ascending: true });
  const rows = (data ?? []) as RoleRow[];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const [{ data: profiles }, users] = await Promise.all([
    userIds.length
      ? db.from("profiles").select("id, full_name").in("id", userIds)
      : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
    Promise.all(userIds.map((id) => db.auth.admin.getUserById(id))),
  ]);
  const names = new Map((profiles ?? []).map((p: { id: string; full_name: string }) => [p.id, p.full_name]));
  const emails = new Map(users.map((u, i) => [userIds[i]!, u.data.user?.email ?? null]));
  const mfa = new Map(
    users.map((u, i) => [userIds[i]!, (u.data.user?.factors ?? []).some((f) => f.status === "verified")]),
  );

  return (
    <SectionCard {...header}>
      {error ? (
        <EmptyState tone="error" title="We couldn't load staff" description="Refresh the page to try again." />
      ) : userIds.length === 0 ? (
        <EmptyState icon={<Users />} title="No staff yet" description="Invite your first colleague above." />
      ) : (
        <ul className="flex flex-col gap-3">
          {userIds.map((uid) => {
            const name = names.get(uid) || emails.get(uid) || "Unnamed staff member";
            return (
              <li key={uid} className="flex flex-col gap-3 rounded-2xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {name}
                      {uid === actorId ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                    </p>
                    {emails.get(uid) ? (
                      <p className="truncate text-sm text-muted-foreground">{emails.get(uid)}</p>
                    ) : null}
                  </div>
                  <Badge variant={mfa.get(uid) ? "success" : "warning"}>
                    <ShieldCheck aria-hidden /> {mfa.get(uid) ? "2FA on" : "2FA not set up"}
                  </Badge>
                </div>
                <ul className="flex flex-col divide-y rounded-xl bg-muted/40">
                  {rows
                    .filter((r) => r.user_id === uid)
                    .map((r) => {
                      const own = uid === actorId && r.role === "super_admin";
                      return (
                        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                          <span className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-medium">{roleLabel(r.role)}</span>
                            <span className="text-muted-foreground">{scopeLabel(offices, r.country_code, r.office_id)}</span>
                          </span>
                          {own ? (
                            <span className="text-xs text-muted-foreground">
                              Can&apos;t remove your own super admin role
                            </span>
                          ) : (
                            <RemoveRoleButton userRoleId={r.id} role={roleLabel(r.role)} name={name} />
                          )}
                        </li>
                      );
                    })}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
