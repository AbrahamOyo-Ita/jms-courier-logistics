import type { Metadata } from "next";
import { Users } from "lucide-react";

import { BizPage, NoBusiness, Panel } from "@/components/biz/biz-shell";
import { InviteForm, InviteRow, MemberRow } from "@/components/biz/team-manager";
import { MERCHANT_PERMISSIONS, type MerchantPermission } from "@/lib/merchant/permissions";
import { adminDb } from "@/server/db";
import { getMerchantContext } from "@/server/merchant/context";

export const metadata: Metadata = { title: "Team" };

const asPermissions = (p: unknown): MerchantPermission[] =>
  Array.isArray(p) ? p.filter((x): x is MerchantPermission => (MERCHANT_PERMISSIONS as readonly string[]).includes(x)) : [];

export default async function Page() {
  const ctx = await getMerchantContext();
  if (!ctx) return <NoBusiness />;
  const canManage = ctx.can("manage_team");
  const db = adminDb();
  const [{ data: members }, { data: invites }] = await Promise.all([
    db.from("organization_members").select("user_id,role,permissions,created_at").eq("organization_id", ctx.org.id).order("created_at"),
    canManage
      ? db
          .from("merchant_team_invites")
          .select("id,email,permissions,expires_at")
          .eq("organization_id", ctx.org.id)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; email: string; permissions: string[]; expires_at: string }[] }),
  ]);
  const ids = (members ?? []).map((m) => m.user_id as string);
  const [{ data: profiles }, emails] = await Promise.all([
    ids.length ? db.from("profiles").select("id,full_name").in("id", ids) : Promise.resolve({ data: [] as { id: string; full_name: string }[] }),
    Promise.all(ids.map(async (id) => [id, (await db.auth.admin.getUserById(id)).data.user?.email ?? ""] as const)),
  ]);
  const nameOf = new Map((profiles ?? []).map((p) => [p.id as string, p.full_name as string]));
  const emailOf = new Map(emails);

  return (
    <BizPage
      icon={Users}
      eyebrow="Workspace"
      title="Team"
      description="Invite colleagues and choose what each one can do. The owner always has full access; everyone else can see the business's shipments plus the permissions you grant."
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <Panel title={`Members (${members?.length ?? 0})`}>
          <ul className="divide-y">
            {(members ?? []).map((m) => (
              <MemberRow
                key={m.user_id}
                userId={m.user_id}
                name={nameOf.get(m.user_id) ?? ""}
                email={emailOf.get(m.user_id) ?? ""}
                role={m.role}
                permissions={asPermissions(m.permissions)}
                isSelf={m.user_id === ctx.userId}
                canManage={canManage}
              />
            ))}
          </ul>
        </Panel>
        {canManage ? (
          <div className="space-y-4">
            <Panel title="Invite a colleague" description="They get an email link that works for seven days. They must sign in with the same address.">
              <InviteForm />
            </Panel>
            <Panel title="Open invitations">
              {invites?.length ? (
                <ul className="divide-y">
                  {invites.map((i) => (
                    <InviteRow key={i.id} id={i.id} email={i.email} permissions={asPermissions(i.permissions)} expiresAt={i.expires_at} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No invitations waiting.</p>
              )}
            </Panel>
          </div>
        ) : (
          <Panel title="Managing the team">
            <p className="text-sm text-muted-foreground">Ask the account owner, or a member with the Manage team permission, to invite people or change access.</p>
          </Panel>
        )}
      </div>
    </BizPage>
  );
}
