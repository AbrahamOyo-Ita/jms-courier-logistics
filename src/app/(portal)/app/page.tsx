import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Bus,
  Globe2,
  MapPin,
  Package,
  PackagePlus,
  Plane,
  Search,
  Ship,
  Truck,
  Wallet,
  Weight,
} from "lucide-react";

import { PortalHome } from "@/components/portal/portal-home";
import { listServices } from "@/server/transport/queries";

export const metadata: Metadata = { title: "Home" };

const MODES = [
  { mode: "road", label: "Road", icon: Bus, body: "Buses and cars between cities" },
  { mode: "sea", label: "Sea", icon: Ship, body: "Boats and ferries on waterways" },
  { mode: "air", label: "Air", icon: Plane, body: "Flights within Nigeria" },
] as const;

const PACKAGES = [
  { href: "/app/ship/new", label: "Local delivery", icon: MapPin },
  { href: "/app/ship/new", label: "Interstate", icon: Truck },
  { href: "/app/ship/new", label: "Nationwide", icon: Package },
  { href: "/app/ship/new", label: "International", icon: Globe2 },
  { href: "/app/trips", label: "Heavy luggage collection", icon: Weight },
] as const;

/** Customer home: the two primary services (PART D, D3), then the existing quick actions. */
export default async function CustomerHome() {
  const services = await listServices();
  const live = new Set(services.filter((s) => s.status === "active").map((s) => s.mode));
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Main services" className="grid gap-4 lg:grid-cols-2">
        <div className="relative isolate overflow-hidden rounded-[28px] bg-navy-900 p-6 text-white sm:p-7">
          <div className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-blue-600/30 blur-3xl" />
          <p className="text-xs font-semibold tracking-widest text-gold-400 uppercase">JMS Logistics &amp; Transport</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Travel by road, sea or air
          </h2>
          <p className="mt-1 text-sm text-slate-100/80">
            Pick a seat, pay from your JMS wallet and board with a QR ticket.
          </p>
          <ul className="mt-5 grid gap-2 sm:grid-cols-3">
            {MODES.map((m) => {
              const on = live.has(m.mode);
              const body = (
                <>
                  <m.icon className="size-5 text-gold-400" aria-hidden />
                  <span className="mt-2 block font-semibold">{m.label}</span>
                  <span className="block text-xs text-slate-100/70">{on ? m.body : "Coming soon"}</span>
                </>
              );
              return (
                <li key={m.mode}>
                  {on ? (
                    <Link
                      href={`/app/ride?mode=${m.mode}`}
                      className="block h-full rounded-2xl border border-white/15 bg-white/10 p-4 transition-colors hover:bg-white/15"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div
                      className="h-full rounded-2xl border border-white/10 bg-white/5 p-4 opacity-70"
                      aria-disabled="true"
                    >
                      {body}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/app/ride"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-gold-500 px-5 text-sm font-bold text-navy-950"
            >
              Find a trip <ArrowUpRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/app/trips"
              className="inline-flex h-11 items-center rounded-full border border-white/20 px-5 text-sm font-semibold"
            >
              My trips
            </Link>
          </div>
        </div>
        <div className="rounded-[28px] border bg-card p-6 shadow-sm sm:p-7">
          <p className="text-xs font-semibold tracking-widest text-blue-700 uppercase">Send a package</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Deliver anything, anywhere
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Local, interstate, nationwide and international, with live tracking.
          </p>
          <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PACKAGES.map((p) => (
              <li key={p.label}>
                <Link
                  href={p.href}
                  className="flex h-full flex-col rounded-2xl border p-3 text-sm font-semibold transition-colors hover:border-blue-500 hover:bg-blue-50/50"
                >
                  <p.icon className="mb-2 size-5 text-blue-700" aria-hidden />
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/app/ship/new"
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-blue-700 px-5 text-sm font-bold text-white"
          >
            Send a package <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
      <PortalHome
        greeting="Welcome to JMS"
        intro="Everything else you need, in one place."
        actions={[
          {
            href: "/app/ship/new",
            label: "Get a delivery price",
            description: "Book a pickup or drop-off.",
            icon: PackagePlus,
          },
          { href: "/track", label: "Track a parcel", description: "Enter a JMS tracking ID.", icon: Search },
          {
            href: "/app/wallet",
            label: "JMS wallet",
            description: "Top up to pay for trips and deliveries.",
            icon: Wallet,
          },
        ]}
        empty={{
          title: "No shipments yet",
          description: "When you book a delivery it will appear here with live tracking.",
          cta: { href: "/app/ship/new", label: "Send a package" },
        }}
      />
    </div>
  );
}
