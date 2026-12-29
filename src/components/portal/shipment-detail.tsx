import Link from "next/link";
import { ArrowLeft, CalendarClock, FileText, Headphones, MapPinned, Share2, ShieldCheck } from "lucide-react";

import { milestonesFor, STATUS_META } from "@/lib/tracking/statuses";
import type { PrivateShipment } from "@/server/tracking/private-tracking";
import { Timeline } from "@/components/ui/timeline";
import { StatusPill } from "@/components/ui/status-pill";
import { CopyTrackingLink } from "./tracking-link";
import { LiveShipmentMap } from "./live-shipment-map";
import { RiderRating } from "./rider-rating";

export function ShipmentDetail({ shipment: s, basePath }: { shipment: PrivateShipment; basePath: string }) {
  const international = s.trackingId.split("-")[1] !== s.trackingId.split("-")[2];
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link
        href={`${basePath}/shipments`}
        className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-highlight hover:underline"
      >
        <ArrowLeft className="size-4" /> Shipments
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-[28px] bg-navy-900 p-6 text-white md:p-8">
        <div>
          <p className="text-xs font-bold tracking-widest text-gold-400 uppercase">Shipment detail</p>
          <h2 className="mt-2 font-display text-2xl font-bold break-all md:text-4xl">{s.trackingId}</h2>
          <p className="mt-2 text-sm text-white/70">
            Booked {new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(new Date(s.createdAt))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status={s.status} />
          <CopyTrackingLink id={s.trackingId} />
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <div className="space-y-6">
          <section className="rounded-[24px] border bg-card p-6">
            <div className="flex items-center gap-2 text-blue-700 dark:text-highlight">
              <MapPinned className="size-5" aria-hidden />
              <h3 className="font-display text-lg font-bold text-foreground">Journey</h3>
            </div>
            <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div>
                <p className="text-xs text-muted-foreground">From</p>
                <p className="font-semibold">{s.origin}</p>
              </div>
              <span className="text-muted-foreground">→</span>
              <div>
                <p className="text-xs text-muted-foreground">To</p>
                <p className="font-semibold">{s.destination}</p>
              </div>
            </div>
            <LiveShipmentMap
              shipmentId={s.id}
              origin={s.originPosition}
              destination={s.destinationPosition}
              originLabel={s.origin}
              destinationLabel={s.destination}
              live={s.status === "out_for_delivery"}
            />
          </section>
          {s.riderReview && <RiderRating jobId={s.riderReview.jobId} existing={s.riderReview.rating} />}
          <section className="rounded-[24px] border bg-card p-6">
            <h3 className="font-display text-lg font-bold">Tracking history</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Every scan is kept in order. Corrections appear as new events.
            </p>
            {s.events.length ? (
              <Timeline className="mt-6" events={s.events} expected={milestonesFor({ international })} />
            ) : (
              <p className="mt-6 rounded-xl bg-accent p-4 text-sm">
                No scans have been recorded yet. Current status: {STATUS_META[s.status].label}.
              </p>
            )}
          </section>
        </div>
        <aside className="space-y-6">
          <section className="rounded-[24px] border bg-card p-6">
            <div className="flex items-center gap-2">
              <CalendarClock className="size-5 text-blue-700 dark:text-highlight" aria-hidden />
              <h3 className="font-display font-bold">Estimated delivery</h3>
            </div>
            <p className="mt-3 text-lg font-semibold">
              {s.eta
                ? new Intl.DateTimeFormat("en-NG", { dateStyle: "full" }).format(new Date(s.eta))
                : "Awaiting an estimate"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">Estimates may change as your parcel moves.</p>
          </section>
          <section className="rounded-[24px] border bg-card p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-blue-700 dark:text-highlight" aria-hidden />
              <h3 className="font-display font-bold">Proof of delivery</h3>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {s.pod
                ? `Delivery confirmed with ${s.pod.method.toUpperCase()} verification on ${new Intl.DateTimeFormat("en-NG", { dateStyle: "medium" }).format(new Date(s.pod.createdAt))}.`
                : "Available after the parcel is delivered and verified."}
            </p>
            {s.pod?.photoUrl || s.pod?.signatureUrl ? (
              <div className="mt-4 flex flex-wrap gap-3">
                {s.pod.photoUrl ? (
                  <a
                    href={s.pod.photoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-blue-700 dark:text-highlight underline"
                  >
                    View delivery photo
                  </a>
                ) : null}
                {s.pod.signatureUrl ? (
                  <a
                    href={s.pod.signatureUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-blue-700 dark:text-highlight underline"
                  >
                    View receiver signature
                  </a>
                ) : null}
              </div>
            ) : null}
          </section>
          <section className="rounded-[24px] border bg-card p-6">
            <div className="flex items-center gap-2">
              <FileText className="size-5 text-blue-700 dark:text-highlight" aria-hidden />
              <h3 className="font-display font-bold">Documents</h3>
            </div>
            {s.hasDocuments ? (
              <div className="mt-4 flex flex-col gap-2 text-sm font-semibold text-blue-700 dark:text-highlight">
                <a
                  href={`/api/shipments/${s.id}/documents/label`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  4 × 6 shipping label PDF
                </a>
                <a
                  href={`/api/shipments/${s.id}/documents/invoice`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  Commercial invoice PDF
                </a>
                {international && (
                  <a
                    href={`/api/shipments/${s.id}/documents/customs`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    Customs declaration PDF
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                No shipping documents are attached to this shipment yet.
              </p>
            )}
          </section>
          <div className="grid gap-3">
            <Link
              href={`/track/${s.trackingId}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-card px-5 text-sm font-semibold hover:bg-accent"
            >
              <Share2 className="size-4" /> Public tracking view
            </Link>
            <Link
              href={`${basePath}/support?tracking=${encodeURIComponent(s.trackingId)}#new-request`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-card px-5 text-sm font-semibold hover:bg-accent"
            >
              <Headphones className="size-4" /> Get help with this shipment
            </Link>
            {s.status !== "cancelled" && s.status !== "booked" ? (
              <Link
                href={`${basePath}/claims/new?shipment=${s.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border bg-card px-5 text-sm font-semibold hover:bg-accent"
              >
                <ShieldCheck className="size-4" /> File a claim
              </Link>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
