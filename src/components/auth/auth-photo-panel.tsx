"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Clock3, Handshake, Headset, ShieldCheck } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";

type Scene = { src: string; alt: string; eyebrow: string; line: string };

const SCENES: { match: (p: string) => boolean; scene: Scene }[] = [
  {
    match: (p) => p.startsWith("/signup/business"),
    scene: {
      src: "/images/hero/warehouse-operations-in-golden-light.jpg",
      alt: "Warehouse team sorting parcels in a busy fulfilment hub",
      eyebrow: "Business accounts",
      line: brand.lines.partner,
    },
  },
  {
    match: (p) => p.startsWith("/signup"),
    scene: {
      src: "/images/hero/golden-hour-container-port.jpg",
      alt: "Shipping containers stacked at a port at golden hour",
      eyebrow: "Road · Air · Sea",
      line: brand.lines.global,
    },
  },
  {
    match: (p) => p.startsWith("/verify") || p.startsWith("/onboarding"),
    scene: {
      src: "/images/hero/golden-route-on-a-smartphone-map.jpg",
      alt: "A delivery route shown on a smartphone map",
      eyebrow: "Live tracking",
      line: brand.lines.reach,
    },
  },
  {
    match: (p) => p.startsWith("/forgot-password") || p.startsWith("/reset-password"),
    scene: {
      src: "/images/hero/warehouse-worker-scanning-package.jpg",
      alt: "Warehouse worker scanning a parcel barcode",
      eyebrow: "Safe & Secure",
      line: brand.lines.pillars,
    },
  },
];

const DEFAULT_SCENE: Scene = {
  src: "/images/hero/golden-hour-package-handoff.jpg",
  alt: "A JMS courier handing a parcel to a customer",
  eyebrow: "Local · Nationwide · International",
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
        "relative hidden self-start overflow-hidden rounded-[28px] bg-navy-950",
        wide
          ? "xl:sticky xl:top-4 xl:flex xl:h-[calc(100svh-2rem)] xl:flex-col"
          : "lg:sticky lg:top-4 lg:flex lg:h-[calc(100svh-2rem)] lg:flex-col",
      )}
    >
      <Image
        key={scene.src}
        src={scene.src}
        alt={scene.alt}
        fill
        priority
        sizes="(min-width: 1024px) 48vw, 1px"
        className="object-cover motion-safe:animate-in motion-safe:duration-700 motion-safe:fade-in"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(6,18,46,0.45)_0%,rgba(6,18,46,0)_30%,rgba(6,18,46,0.25)_55%,rgba(6,18,46,0.92)_100%)]"
      />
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
        <span className="w-fit rounded-full border border-white/30 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-white/90 uppercase backdrop-blur-sm">
          {scene.eyebrow}
        </span>
        <p className="max-w-[16ch] font-display text-[clamp(2.25rem,3.6vw,3.5rem)] leading-[1.02] font-extrabold tracking-[-0.02em] text-white">
          {lead} <span className="block text-gold-400">{rest.join(" ")}</span>
        </p>
        <p className="max-w-md text-base text-white/80">{scene.line}</p>
        <ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-white/15 pt-5 xl:grid-cols-4">
          {PILLARS.map((p) => (
            <li key={p.label} className="flex items-center gap-2 text-sm text-white/85">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/10 text-gold-400">
                <p.icon className="size-4" aria-hidden />
              </span>
              {p.label}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
