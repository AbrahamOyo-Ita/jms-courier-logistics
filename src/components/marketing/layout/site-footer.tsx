import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Mail, MapPin, MessageCircle, Phone, type LucideIcon } from "lucide-react";

import { brand, isPlaceholder } from "@/lib/config/brand";
import { cn } from "@/lib/utils";
import { showPlaceholders } from "@/lib/content/visibility";
import { FOOTER_COLUMNS, type NavLink } from "@/lib/marketing/site-map";
import { whatsappUrl } from "@/lib/marketing/contact";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { CookieSettingsButton } from "@/components/analytics/analytics-consent";
import { BackToTop } from "./back-to-top";
import { FooterInstall } from "./footer-install";
import { NewsletterForm } from "./newsletter-form";
import { SocialIcons } from "./social-icons";
import { getContact, getSocialLinks } from "@/server/content/settings";

/**
 * Accepted through Paystack and Flutterwave. The official marks, unchanged, fetched by
 * scripts/fetch-payment-logos.py. Heights differ so that they look the same size.
 */
const PAYMENTS = [
  { name: "Paystack", file: "paystack", width: 157, height: 28, className: "h-5 md:h-6" },
  { name: "Flutterwave", file: "flutterwave", width: 1013, height: 241, className: "h-9 md:h-11" },
  { name: "Visa", file: "visa", width: 1000, height: 325, className: "h-6 md:h-7" },
  { name: "Mastercard", file: "mastercard", width: 1000, height: 618, className: "h-8 md:h-9" },
  { name: "Verve", file: "verve", width: 80, height: 29, className: "h-7 md:h-8" },
] as const;

/** One way to reach JMS. A value the client has not supplied never shows in production. */
function ContactRow({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  href: string;
}) {
  const missing = isPlaceholder(value);
  if (missing && !showPlaceholders()) return null;
  return (
    <li className="border-t border-white/20 first:border-t-0">
      {missing ? (
        <span className="flex items-center gap-3 py-3.5">
          <Icon aria-hidden className="size-5 shrink-0 text-gold-400" />
          <Badge variant="placeholder">{`[PLACEHOLDER: ${label.toLowerCase()}]`}</Badge>
        </span>
      ) : (
        <a
          href={href}
          className="group/row flex items-center gap-3 rounded-lg py-3.5 transition-colors outline-none hover:text-gold-400 focus-visible:ring-2 focus-visible:ring-white"
          {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          <Icon aria-hidden className="size-5 shrink-0 text-gold-400" />
          <span className="sr-only">{label}: </span>
          <span className="min-w-0 flex-1 truncate font-medium">{value}</span>
          <ArrowRight
            aria-hidden
            className="size-4 shrink-0 text-white/60 transition-[translate,color] duration-300 group-hover/row:translate-x-1 group-hover/row:text-gold-400"
          />
        </a>
      )}
    </li>
  );
}

function LinkColumn({ title, links, wide = false }: { title: string; links: NavLink[]; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2 lg:col-span-4" : "lg:col-span-2"}>
      <h3 className="font-display text-lg font-bold tracking-[-0.01em] text-gold-400">{title}</h3>
      <ul className={cn("mt-2 lg:mt-3", wide && "grid grid-cols-2 gap-x-4")}>
        {links.map((l) => (
          <li key={l.href + l.label}>
            <Link href={l.href} className="footer-link">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const linkColumns = FOOTER_COLUMNS.filter((c) => c.title !== "Legal");
const legalLinks = FOOTER_COLUMNS.filter((c) => c.title === "Legal").flatMap((c) => c.links);

/**
 * The footer, as a counter with everything on it: find a parcel, reach a person, visit the
 * office, then every page of the site in plain columns, and how to pay.
 */
export async function SiteFooter() {
  const { headOffice } = brand;
  const [contact, socials] = await Promise.all([getContact(), getSocialLinks()]);
  const wa = whatsappUrl(undefined, contact.whatsapp);
  const phone = isPlaceholder(contact.phone) ? null : contact.phone;
  const year = new Date().getFullYear();
  const tile = "relative overflow-hidden rounded-[26px] p-6 lg:p-7";
  return (
    <footer className="bg-navy-950 text-white">
      <div className="mx-auto w-full max-w-[1720px] px-3 pt-3 md:px-4 md:pt-4">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 lg:grid-cols-12">
          {/* Who is speaking. */}
          <div
            className={cn(
              tile,
              "isolate flex min-h-[300px] flex-col justify-between gap-10 md:col-span-2 lg:col-span-5",
            )}
          >
            <Image
              src="/images/hero/blue-and-gold-courier-at-golden-hour.jpg"
              alt="A JMS courier carrying a parcel from a blue and gold van"
              fill
              sizes="(min-width: 1024px) 42vw, 100vw"
              quality={72}
              className="-z-20 object-cover object-[68%_30%]"
            />
            <div
              aria-hidden
              className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(6,18,46,0.92)_0%,rgba(6,18,46,0.62)_42%,rgba(6,18,46,0)_78%)]"
            />
            <Link href="/" aria-label="JMS Courier & Logistics, home" className="w-fit">
              <Logo tone="white" className="h-16" />
            </Link>
            <div className="flex flex-col items-start gap-5">
              <p className="max-w-[14ch] font-display text-[clamp(1.75rem,2.7vw,2.6rem)] leading-[1.05] font-extrabold tracking-[-0.035em]">
                {brand.tagline}
              </p>
              <div className="flex flex-wrap items-center gap-3 empty:hidden">
                <FooterInstall />
                <SocialIcons
                  links={socials}
                  itemClassName="bg-navy-950/50 text-white hover:bg-white hover:text-navy-950 focus-visible:outline-white"
                />
              </div>
            </div>
          </div>

          {/* A person. */}
          <div className={cn(tile, "flex flex-col justify-between gap-6 bg-blue-700 lg:col-span-4")}>
            <div>
              <h2 className="font-display text-xl font-bold tracking-[-0.02em]">Talk to our team</h2>
              {phone ? (
                <a
                  href={`tel:${phone.replace(/\s/g, "")}`}
                  className="mt-3 block w-fit rounded-lg font-display text-[clamp(1.75rem,2.35vw,2.3rem)] leading-tight font-extrabold tracking-[-0.035em] whitespace-nowrap transition-colors outline-none hover:text-gold-400 focus-visible:ring-2 focus-visible:ring-white"
                >
                  <span className="sr-only">Phone: </span>
                  {phone}
                </a>
              ) : null}
            </div>
            <ul>
              {phone ? null : <ContactRow icon={Phone} label="Phone" value={contact.phone} href="tel:" />}
              {wa ? <ContactRow icon={MessageCircle} label="WhatsApp" value="Chat on WhatsApp" href={wa} /> : null}
              <ContactRow icon={Mail} label="Email" value={contact.email} href={`mailto:${contact.email}`} />
              <ContactRow icon={MessageCircle} label="Form" value="Send us a message" href="/contact#contact-form" />
            </ul>
          </div>

          <div className="grid gap-3 lg:col-span-3">
            {/* A plain form: it works before any script has loaded. */}
            <form
              action="/track"
              method="get"
              className={cn(tile, "flex flex-col justify-between gap-5 bg-gold-400 text-navy-950")}
            >
              <label htmlFor="footer-track" className="font-display text-xl font-bold tracking-[-0.02em]">
                Where is my parcel?
              </label>
              <span className="flex h-13 items-center rounded-full bg-white pr-1.5 pl-5 focus-within:ring-[3px] focus-within:ring-navy-950/40">
                <input
                  id="footer-track"
                  name="id"
                  required
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="JMS-NG-NG-000431"
                  className="min-w-0 flex-1 bg-transparent font-mono text-sm uppercase outline-none placeholder:text-slate-600"
                />
                <button
                  type="submit"
                  aria-label="Track"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-navy-950 text-gold-400 transition-colors outline-none hover:bg-blue-700 hover:text-white focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <ArrowRight aria-hidden className="size-5" />
                </button>
              </span>
            </form>
            <Link
              href="/network/offices/calabar"
              className={cn(
                tile,
                "group/office flex flex-col justify-between gap-5 bg-white text-slate-900 outline-none focus-visible:ring-[3px] focus-visible:ring-gold-400",
              )}
            >
              <span className="flex items-center justify-between font-display text-xl font-bold tracking-[-0.02em]">
                Visit the office
                <span
                  aria-hidden
                  className="grid size-10 place-items-center rounded-full bg-blue-700 text-white transition-colors duration-300 group-hover/office:bg-gold-400 group-hover/office:text-navy-950"
                >
                  <MapPin className="size-5" />
                </span>
              </span>
              <span className="leading-snug text-slate-600">
                {headOffice.street}, {headOffice.city}, {headOffice.region}, {headOffice.country}
              </span>
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1720px] px-5 md:px-10 lg:px-11">
        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-6 gap-y-9 py-10 md:grid-cols-4 lg:grid-cols-12 lg:gap-x-8 lg:py-11"
        >
          {linkColumns.map((c) => (
            <LinkColumn key={c.title} {...c} wide={c.links.length > 6} />
          ))}
        </nav>
      </div>

      <div className="mx-auto w-full max-w-[1720px] px-3 md:px-4">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-12">
          <div className={cn(tile, "flex flex-col justify-center gap-5 bg-white text-slate-900 lg:col-span-7")}>
            <p className="font-display text-lg font-bold tracking-[-0.01em]">Pay safely, your way</p>
            <ul
              aria-label="Accepted payment methods"
              className="flex flex-wrap items-center gap-x-7 gap-y-4 lg:justify-between lg:gap-x-5"
            >
              {PAYMENTS.map((m) => (
                <li key={m.name}>
                  <Image
                    src={`/images/payments/${m.file}.svg`}
                    alt={m.name}
                    width={m.width}
                    height={m.height}
                    unoptimized
                    className={cn("w-auto", m.className)}
                  />
                </li>
              ))}
            </ul>
          </div>
          <div className={cn(tile, "border border-white/15 lg:col-span-5")}>
            <Suspense>
              <NewsletterForm />
            </Suspense>
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[1720px] flex-col gap-4 px-5 py-6 text-sm text-white/75 md:px-10 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:px-11">
        <ul className="flex flex-wrap gap-x-5 lg:order-2">
          {legalLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="inline-flex min-h-9 items-center transition-colors hover:text-gold-400">
                {l.label}
              </Link>
            </li>
          ))}
          <li className="empty:hidden">
            <CookieSettingsButton className="min-h-9 transition-colors hover:text-gold-400" />
          </li>
        </ul>
        <p>
          © {year} {brand.name}. All rights reserved.
        </p>
        <div className="lg:order-3">
          <BackToTop />
        </div>
      </div>
    </footer>
  );
}
