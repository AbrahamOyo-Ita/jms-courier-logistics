import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Navigation, Package, PhoneCall } from "lucide-react";
import { getPortalSession } from "@/server/auth/session";
import { userDb } from "@/server/db";
import { PickupScan } from "@/components/rider/pickup-scan";
import { LiveLocation } from "@/components/rider/live-location";
import { RiderSupport } from "@/components/rider/rider-support";
import { DeliveryFlow } from "@/components/rider/delivery-flow";

type Address = { name?: string; line1?: string; line2?: string; city?: string; countryCode?: string; phone?: string };
function asAddress(value: unknown): Address {
  return typeof value === "object" && value !== null ? (value as Address) : {};
}
function AddressCard({ title, value }: { title: string; value: Address }) {
  const full = [value.line1, value.line2, value.city, value.countryCode].filter(Boolean).join(", ");
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(full)}`;
  const appleUrl = `https://maps.apple.com/?q=${encodeURIComponent(full)}`;
  return (
    <section className="rounded-[24px] border bg-card p-5">
      <p className="text-xs font-bold tracking-wider text-blue-700 dark:text-highlight uppercase">{title}</p>
      <h3 className="mt-2 font-display text-lg font-bold">{value.name ?? "Contact"}</h3>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">
        {full || "Address is being confirmed by dispatch."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-1 rounded-xl bg-blue-700 px-3 text-xs font-bold text-white"
        >
          <Navigation className="size-4" />
          Google Maps
        </a>
        <a
          href={appleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-1 rounded-xl border px-3 text-xs font-semibold"
        >
          <MapPin className="size-4" />
          Apple Maps
        </a>
      </div>
    </section>
  );
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getPortalSession();
  if (session.kind !== "user") notFound();
  const db = await userDb();
  const { data: job } = await db
    .from("delivery_jobs")
    .select("id,kind,status,shipment_id,arrived_at")
    .eq("shipment_id", id)
    .eq("rider_id", session.user.id)
    .eq("status", "in_progress")
    .maybeSingle();
  if (!job) notFound();
  const [{ data: shipment }, { data: parcels }, { data: tickets }] = await Promise.all([
    db
      .from("shipments")
      .select("tracking_id,status,origin_city_id,destination_city_id,pickup_address,delivery_address")
      .eq("id", id)
      .single(),
    db.from("shipment_parcels").select("id,quantity,actual_grams").eq("shipment_id", id),
    db
      .from("support_tickets")
      .select("id,subject,status,description,created_at")
      .eq("shipment_id", id)
      .eq("customer_user_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  if (!shipment) notFound();
  const ticket = tickets?.[0];
  const { data: replies } = ticket
    ? await db
        .from("support_replies")
        .select("id,body,author_id,created_at")
        .eq("ticket_id", ticket.id)
        .eq("visibility", "customer")
        .order("created_at")
    : { data: [] };
  const pickup = asAddress(shipment.pickup_address),
    delivery = asAddress(shipment.delivery_address);
  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <Link href="/rider" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-highlight">
        <ArrowLeft className="size-4" />
        All jobs
      </Link>
      <header className="rounded-[28px] bg-[#071c45] p-7 text-white">
        <p className="text-xs font-bold tracking-wider text-[#efc273] uppercase">
          {job.kind.replaceAll("_", " ")} · In progress
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
          {shipment.origin_city_id} → {shipment.destination_city_id}
        </h2>
        <p className="mt-2 font-mono text-sm text-[#c2d0ed]">{shipment.tracking_id}</p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        <AddressCard title="Pickup" value={pickup} />
        <AddressCard title="Delivery" value={delivery} />
      </div>
      <section className="rounded-[24px] border bg-card p-5">
        <div className="flex items-center gap-3">
          <Package className="size-5 text-blue-700 dark:text-highlight" />
          <h3 className="font-display text-lg font-bold">Parcel details</h3>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {(parcels ?? []).reduce((sum, parcel) => sum + parcel.quantity, 0)} parcel units ·{" "}
          {(parcels ?? []).reduce((sum, parcel) => sum + parcel.actual_grams, 0) / 1000} kg declared. Verify the label
          and physical parcel at handover.
        </p>
      </section>
      {job.kind === "pickup" && shipment.status !== "collected" ? (
        <PickupScan shipmentId={id} trackingId={shipment.tracking_id} />
      ) : null}
      {job.kind === "delivery" && shipment.status === "out_for_delivery" ? (
        <>
          <LiveLocation shipmentId={id} />
          <DeliveryFlow jobId={job.id} shipmentId={id} trackingId={shipment.tracking_id} arrivedAt={job.arrived_at} />
        </>
      ) : null}
      {job.kind === "delivery" && shipment.status !== "out_for_delivery" ? (
        <p className="rounded-2xl border bg-card p-5 text-sm text-muted-foreground">
          Delivery confirmation opens when dispatch marks this parcel out for delivery.
        </p>
      ) : null}
      <RiderSupport shipmentId={id} ticket={ticket ?? null} replies={replies ?? []} userId={session.user.id} />
      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <PhoneCall className="size-4" />
        For privacy, request a callback from support instead of sharing personal numbers.
      </p>
    </div>
  );
}
