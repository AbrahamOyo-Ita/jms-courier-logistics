"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Clock3, Handshake, Headset, ShieldCheck } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";
import { HorizonGround } from "@/components/marketing/horizon/arc";

type Scene = { src: string; alt: string; line: string };

const SCENES: { match: (p: string) => boolean; scene: Scene }[] = [
  {
    match: (p) => p.startsWith("/signup/business"),
    scene: {
      src: "/images/hero/warehouse-operations-in-golden-light.jpg",
      alt: "Warehouse team sorting parcels in a busy fulfilment hub",
      line: brand.lines.partner,
    },
  },
  {
    match: (p) => p.startsWith("/signup"),
    scene: {
      src: "/images/hero/golden-hour-container-port.jpg",
      alt: "Shipping containers stacked at a port at golden hour",
      line: brand.lines.global,
    },
  },
  {
    match: (p) => p.startsWith("/verify") || p.startsWith("/onboarding"),
    scene: {
      src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
      alt: "A delivery route shown on a smartphone map",
      line: brand.lines.reach,
    },
  },
  {
    match: (p) => p.startsWith("/forgot-password") || p.startsWith("/reset-password"),
    scene: {
      src: "/images/hero/warehouse-worker-scanning-package.jpg",
      alt: "Warehouse worker scanning a parcel barcode",
      line: brand.lines.pillars,
    },
  },
];

const DEFAULT_SCENE: Scene = {
  src: "/images/hero/golden-hour-package-handoff.jpg",
  alt: "A JMS courier handing a parcel to a customer",
  line: brand.lines.connection,
};

const PILLARS = [
  { icon: Clock3, label: "On-Time Delivery" },
  { icon: ShieldCheck, label: "Safe & Secure" },
  { icon: Handshake, label: "Trusted Partner" },
  { icon: Headset, label: "Dedicated Support" },
];

/** Desktop brand panel: photograph, logo, tagline and the four value pillars. */
export function AuthPhotoPanel({ wide = false }: { wide?: boolean }) {
  const pathname = usePathname() ?? "";
  const scene = SCENES.find((s) => s.match(pathname))?.scene ?? DEFAULT_SCENE;
  const [lead, ...rest] = brand.tagline.split(/(?<=\.)\s+/);
  return (
    <aside
      aria-label={`${brand.name}`}
      className={cn(
        "relative isolate hidden self-start overflow-hidden bg-navy-950",
        wide ? "xl:sticky xl:top-0 xl:flex xl:h-svh xl:flex-col" : "lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col",
      )}
    >
      {/* The photo ends on the horizon, like the hero on a phone. */}
      <div key={scene.src} className="absolute inset-x-0 top-0 h-[60%] overflow-hidden">
        <Image
          src={scene.src}
          alt={scene.alt}
          fill
          priority
          quality={72}
          sizes="(min-width: 1024px) 50vw, 1px"
          className="photo-drift object-cover"
        />
        <div aria-hidden className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-navy-950/70 to-transparent" />
        <HorizonGround className="h-[clamp(48px,6vw,96px)]" />
      </div>
      <div className="relative flex items-center justify-between gap-4 p-7">
        <Link href="/" className="rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-white/40">
          <Logo tone="white" className="h-11" />
        </Link>
        <Link
          href="/"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-medium text-white backdrop-blur-md transition-colors outline-none hover:bg-white/20 focus-visible:ring-4 focus-visible:ring-white/40"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to site
        </Link>
      </div>
      <div className="relative mt-auto flex flex-col gap-5 p-8 xl:p-10">
        <p className="font-display text-[clamp(2.5rem,4.6vw,4.75rem)] leading-[0.95] font-extrabold tracking-[-0.045em] text-gold-400">
          {lead} <span className="block">{rest.join(" ")}</span>
        </p>
        <p className="max-w-md text-base text-white/80">{scene.line}</p>
        <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-white/15 pt-5 xl:grid-cols-4">
          {PILLARS.map((p) => (
            <li key={p.label} className="flex items-center gap-2 text-sm text-white/85">
              <p.icon className="size-5 shrink-0 text-gold-400" aria-hidden />
              {p.label}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
