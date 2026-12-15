import { Users } from "lucide-react";
import { getPartnerOrganization } from "@/server/phase6/partner";
import { adminDb } from "@/server/db";
import { PartnerInviteForm } from "@/components/partner/partner-invite-form";

export default async function Page() {
  const org = await getPartnerOrganization();
  let members: { user_id: string; role: string; created_at: string; name: string }[] = [];
  let invites: { id: string; email: string; expires_at: string; accepted_at: string | null }[] = [];
  if (org?.isAdmin) {
    const db = adminDb();
    const { data } = await db
      .from("organization_members")
      .select("user_id,role,created_at")
      .eq("organization_id", org.id);
    const ids = (data ?? []).map((member) => member.user_id);
    const { data: profiles } = ids.length
      ? await db.from("profiles").select("id,full_name").in("id", ids)
      : { data: [] };
    const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));
    members = (data ?? []).map((member) => ({ ...member, name: names.get(member.user_id) || "Team member" }));
    const { data: invitationRows } = await db
      .from("partner_team_invites")
      .select("id,email,expires_at,accepted_at")
      .eq("organization_id", org.id)
      .order("created_at", { ascending: false })
      .limit(50);
    invites = invitationRows ?? [];
  }
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-10">
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
          <Users className="size-6" />
        </span>
        <h2 className="font-display text-3xl font-bold">Company team</h2>
        <p className="mt-2 text-sm text-[#c2d0ed]">Approved members of {org?.name ?? "your company"}.</p>
      </header>
      {org?.isAdmin && <PartnerInviteForm />}
      <section className="rounded-[24px] border bg-card p-5">
        <h3 className="font-display text-lg font-bold">Members</h3>
        {org && !org.isAdmin ? (
          <p className="mt-3 text-sm text-muted-foreground">A company admin can view the full team.</p>
        ) : (
          <div className="mt-3 divide-y">
            {members.map((member) => (
              <div key={member.user_id} className="flex items-center gap-3 py-4">
                <span className="grid size-10 place-items-center rounded-full bg-blue-50 font-bold text-blue-700">
                  {member.name.slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold">{member.name}</span>
                <span className="rounded-full bg-muted px-3 py-1 text-xs capitalize">
                  {member.role.replaceAll("_", " ")}
                </span>
              </div>
            ))}
            {members.length === 0 && <p className="py-6 text-sm text-muted-foreground">No approved members found.</p>}
          </div>
        )}
      </section>
      {org?.isAdmin && (
        <section className="rounded-[24px] border bg-card p-5">
          <h3 className="font-display text-lg font-bold">Recent invitations</h3>
          <div className="mt-3 divide-y">
            {invites.map((invite) => (
              <div key={invite.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span>{invite.email}</span>
                <span className="text-xs text-muted-foreground">
                  {invite.accepted_at
                    ? "Accepted"
                    : new Date(invite.expires_at).getTime() < Date.now()
                      ? "Expired"
                      : "Pending"}
                </span>
              </div>
            ))}
            {invites.length === 0 && <p className="py-5 text-sm text-muted-foreground">No invitations sent yet.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
