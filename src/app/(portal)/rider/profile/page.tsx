import { BadgeCheck, Bike, FileText, Star, UserRound } from "lucide-react";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";

export default async function Page() {
  const session = await getPortalSession();
  let application: {
    vehicle_type: string | null;
    plate_number: string | null;
    service_city_id: string | null;
    payout_bank_name: string | null;
    payout_account_name: string | null;
    payout_verified_at: string | null;
  } | null = null;
  let documents: { id: string; kind: string; status: string; created_at: string }[] = [];
  let ratings: { rating: number }[] = [];
  if (session.kind === "user") {
    const db = await userDb();
    const [a, d, r] = await Promise.all([
      db
        .from("rider_applications")
        .select("vehicle_type,plate_number,service_city_id,payout_bank_name,payout_account_name,payout_verified_at")
        .eq("user_id", session.user.id)
        .maybeSingle(),
      db
        .from("verification_documents")
        .select("id,kind,status,created_at")
        .eq("owner_user_id", session.user.id)
        .order("created_at", { ascending: false }),
      db.from("rider_reviews").select("rating").eq("rider_id", session.user.id),
    ]);
    if (a.error || d.error || r.error) throw new Error("Unable to load rider profile.");
    application = a.data;
    documents = d.data ?? [];
    ratings = r.data ?? [];
  }
  const average = ratings.length ? ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length : null;
  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-10">
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]">
          <UserRound className="size-6" />
        </span>
        <h2 className="font-display text-3xl font-bold">Rider profile</h2>
        <p className="mt-2 text-sm text-[#c2d0ed]">Your approved details, verification and customer feedback.</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-[24px] border bg-card p-5">
          <Bike className="size-5 text-blue-700 dark:text-highlight" />
          <h3 className="mt-3 font-display text-lg font-bold">Vehicle and service area</h3>
          <p className="mt-2 text-sm capitalize">
            {application?.vehicle_type?.replaceAll("_", " ") ?? "Not recorded"}
            {application?.plate_number ? ` · ${application.plate_number}` : ""}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{application?.service_city_id ?? "Service city pending"}</p>
        </section>
        <section className="rounded-[24px] border bg-card p-5">
          <Star className="size-5 text-[#b8872d]" />
          <h3 className="mt-3 font-display text-lg font-bold">Rating</h3>
          <p className="mt-2 text-sm">
            {average !== null
              ? `${average.toFixed(1)} / 5 from ${ratings.length} review${ratings.length === 1 ? "" : "s"}`
              : "No customer ratings yet"}
          </p>
        </section>
      </div>
      <section className="rounded-[24px] border bg-card p-5">
        <BadgeCheck className="size-5 text-blue-700 dark:text-highlight" />
        <h3 className="mt-3 font-display text-lg font-bold">Payout account</h3>
        <p className="mt-2 text-sm">
          {application?.payout_verified_at
            ? `${application.payout_bank_name ?? "Verified bank"} · ${application.payout_account_name ?? "Account on file"}`
            : "Bank account awaiting verification"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Account numbers are hidden in the rider portal.</p>
      </section>
      <section className="rounded-[24px] border bg-card p-5">
        <h3 className="font-display text-lg font-bold">Submitted documents</h3>
        <div className="mt-3 divide-y">
          {documents.map((document) => (
            <div key={document.id} className="flex items-center gap-3 py-3 text-sm">
              <FileText className="size-4 text-blue-700 dark:text-highlight" />
              <span className="flex-1 capitalize">{document.kind.replaceAll("_", " ")}</span>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold capitalize">
                {document.status}
              </span>
            </div>
          ))}
          {documents.length === 0 && <p className="py-5 text-sm text-muted-foreground">No documents on file.</p>}
        </div>
      </section>
    </div>
  );
}
