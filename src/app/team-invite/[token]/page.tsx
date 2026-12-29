import Link from "next/link";
import { notFound } from "next/navigation";
import { createHash } from "node:crypto";
import { UserPlus } from "lucide-react";
import { getPortalSession } from "@/server/auth/session";
import { adminDb } from "@/server/db";
import { AcceptTeamInvite } from "@/components/biz/team-manager";
import { adminConfigured } from "@/server/auth/availability";

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!adminConfigured() || !/^[0-9a-f]{64}$/.test(token)) notFound();
  const hash = createHash("sha256").update(token).digest("hex");
  const db = adminDb();
  const { data: invite } = await db
    .from("merchant_team_invites")
    .select("email,organization_id,expires_at,accepted_at,revoked_at")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!invite || invite.accepted_at || invite.revoked_at || new Date(invite.expires_at).getTime() < Date.now()) notFound();
  const { data: org } = await db.from("organizations").select("name,kind").eq("id", invite.organization_id).single();
  if (!org || org.kind !== "merchant") notFound();
  const session = await getPortalSession();
  const signedIn = session.kind === "user";
  const matches = signedIn && session.user.email?.toLowerCase() === invite.email.toLowerCase();
  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center px-5 py-12">
      <section className="rounded-[28px] border bg-card p-7 shadow-lg sm:p-10">
        <span className="grid size-12 place-items-center rounded-2xl bg-blue-50 text-blue-700">
          <UserPlus className="size-6" />
        </span>
        <p className="mt-6 text-xs font-bold tracking-wider text-blue-700 uppercase">Business team invitation</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Join {org.name}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Use the invited email address to join the business account on JMS. This link expires{" "}
          {new Date(invite.expires_at).toLocaleString("en-GB")}.
        </p>
        {matches ? (
          <AcceptTeamInvite token={token} />
        ) : (
          <div className="mt-6 space-y-3">
            <p className="text-sm">
              {signedIn
                ? "Sign in with the invited email address to accept."
                : "Sign in or create an account with the invited email address."}
            </p>
            <Link
              href={`/login?next=${encodeURIComponent(`/team-invite/${token}`)}`}
              className="inline-flex h-11 items-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white"
            >
              Sign in to continue
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
