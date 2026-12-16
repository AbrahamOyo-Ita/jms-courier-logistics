import type { Metadata } from "next";
import Link from "next/link";
import { Star } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { ActionForm } from "@/components/transport/action-form";
import { Chip, Empty, Stars } from "@/components/transport/chips";
import { tripDateTime } from "@/components/transport/format";
import { PreviewNote } from "@/components/transport/preview-note";
import { RATING_DIMENSIONS } from "@/lib/transport/ratings";
import { moderateRating } from "@/server/actions/transport-admin";
import { adminDb } from "@/server/db";
import { CASE_PAGE_ROLES, transportStaffPage } from "@/server/transport/admin-page";

export const metadata: Metadata = { title: "Reviews" };

/** Written reviews wait for moderation before anyone else can read them; scores always count. */
export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { live } = await transportStaffPage(CASE_PAGE_ROLES);
  const view = ["pending", "published", "hidden"].includes((await searchParams).view ?? "")
    ? (await searchParams).view!
    : "pending";
  const header = {
    icon: Star,
    eyebrow: "JMS Logistics & Transport",
    title: "Passenger reviews",
    description:
      "Scores count towards driver performance straight away. Written reviews are published only after moderation.",
  };
  if (!live)
    return (
      <BizPage {...header}>
        <PreviewNote />
      </BizPage>
    );
  const { data } = await adminDb()
    .from("trip_ratings")
    .select(
      "booking_id,professionalism,punctuality,safety,cleanliness,service,overall,review,moderation,created_at,transport_drivers(full_name),organizations(name),trips(reference)",
    )
    .eq("moderation", view)
    .order("created_at", { ascending: false })
    .limit(100);
  return (
    <BizPage {...header}>
      <nav aria-label="Filter" className="flex gap-2">
        {["pending", "published", "hidden"].map((v) => (
          <Link
            key={v}
            href={`?view=${v}`}
            aria-current={view === v ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${view === v ? "bg-navy-900 text-white" : "border bg-card"}`}
          >
            {v}
          </Link>
        ))}
      </nav>
      {data?.length ? (
        data.map((r) => (
          <Panel
            key={r.booking_id}
            title={`${(r.transport_drivers as unknown as { full_name: string } | null)?.full_name ?? "Driver"} · ${(r.organizations as unknown as { name: string } | null)?.name ?? ""}`}
            description={`${(r.trips as unknown as { reference: string } | null)?.reference ?? ""} · ${tripDateTime(r.created_at)}`}
            action={
              <Chip tone={r.moderation === "published" ? "success" : r.moderation === "hidden" ? "neutral" : "warning"}>
                {r.moderation}
              </Chip>
            }
          >
            <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-6">
              {RATING_DIMENSIONS.map((d) => (
                <div key={d.key}>
                  <dt className="text-xs text-muted-foreground">{d.label}</dt>
                  <dd>
                    <Stars value={r[d.key]} />
                  </dd>
                </div>
              ))}
            </dl>
            {r.review ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm whitespace-pre-line">{r.review}</p>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">No written review.</p>
            )}
            <div className="mt-3 flex gap-2">
              {r.moderation !== "published" ? (
                <ActionForm
                  action={moderateRating}
                  hidden={{ bookingId: r.booking_id, moderation: "published" }}
                  submitLabel="Publish"
                  tone="secondary"
                />
              ) : null}
              {r.moderation !== "hidden" ? (
                <ActionForm
                  action={moderateRating}
                  hidden={{ bookingId: r.booking_id, moderation: "hidden" }}
                  submitLabel="Hide"
                  tone="danger"
                />
              ) : null}
            </div>
          </Panel>
        ))
      ) : (
        <Panel>
          <Empty
            title="Nothing here"
            body={view === "pending" ? "No reviews waiting for moderation." : `No ${view} reviews.`}
          />
        </Panel>
      )}
    </BizPage>
  );
}
