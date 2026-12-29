import { Suspense } from "react";
import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";

import { brand, isPlaceholder } from "@/lib/config/brand";
import { showPlaceholders } from "@/lib/content/visibility";
import { FOOTER_COLUMNS, socialLinks } from "@/lib/marketing/site-map";
import { whatsappUrl } from "@/lib/marketing/contact";
import { Logo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { CookieSettingsButton } from "@/components/analytics/analytics-consent";
import { BackToTop } from "./back-to-top";
import { FooterInstall } from "./footer-install";
import { NewsletterForm } from "./newsletter-form";
import { SocialIcons } from "./social-icons";

/** Accepted through Paystack and Flutterwave. Shown as text until the official logo files are supplied. */
const PAYMENT_METHODS = ["Paystack", "Flutterwave", "Visa", "Mastercard", "Verve"] as const;

function ContactLine({
  icon: Icon,
  label,
  value,
  href,
}: {
  icon: typeof Phone;
  label: string;
  value: string;
  href?: string;
}) {
  if (isPlaceholder(value)) {
    return showPlaceholders() ? (
      <li className="flex items-center gap-3 text-white/70">
        <Icon aria-hidden className="size-4 shrink-0 text-gold-400" />
        <span className="sr-only">{label}: </span>
        <Badge variant="placeholder">[PLACEHOLDER: {label.toLowerCase()}]</Badge>
      </li>
    ) : null;
  }
  return (
    <li className="flex items-start gap-3">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-gold-400" />
      <span className="sr-only">{label}: </span>
      {href ? (
        <a href={href} className="text-white/85 hover:text-white hover:underline">
          {value}
        </a>
      ) : (
        <span className="text-white/85">{value}</span>
      )}
    </li>
  );
}

export function SiteFooter() {
  const { headOffice, contact } = brand;
  const wa = whatsappUrl();
  const year = new Date().getFullYear();
  return (
    <footer className="px-3 pb-3 md:px-4 md:pb-4">
      <div className="rounded-[28px] bg-navy-950 text-white">
        <div className="mx-auto grid max-w-[1560px] grid-cols-[minmax(0,1fr)] gap-12 px-6 pt-14 pb-10 md:px-10 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)] lg:gap-16 lg:pt-20">
          <div className="flex flex-col gap-6">
            <Link href="/" aria-label="JMS Courier & Logistics, home" className="w-fit">
              <Logo tone="white" className="h-16" />
            </Link>
            <p className="font-display text-xl font-bold text-gold-400">{brand.tagline}</p>
            <p className="text-sm leading-relaxed text-white/75">
              {brand.name} is a global logistics company moving goods by road, air and sea. We deliver locally,
              nationwide across Nigeria and internationally. {brand.lines.connection}
            </p>
            <ul className="flex flex-col gap-3 text-sm">
              <ContactLine
                icon={MapPin}
                label="Office"
                value={`${headOffice.street}, ${headOffice.city}, ${headOffice.region}, ${headOffice.country}`}
              />
              <ContactLine
                icon={Phone}
                label="Phone"
                value={contact.phone}
                href={`tel:${contact.phone.replace(/\s/g, "")}`}
              />
              <ContactLine icon={Mail} label="Email" value={contact.email} href={`mailto:${contact.email}`} />
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              {wa ? (
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#16A34A] px-5 text-sm font-semibold text-white outline-none hover:bg-[#15803D] focus-visible:ring-2 focus-visible:ring-white"
                >
                  <MessageCircle aria-hidden className="size-4" />
                  Chat on WhatsApp
                </a>
              ) : null}
              <SocialIcons
                links={socialLinks()}
                itemClassName="text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-white"
              />
            </div>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 xl:grid-cols-6">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title} className="flex flex-col gap-4">
                <h2 className="text-xs font-semibold tracking-[0.14em] text-white/60 uppercase">{col.title}</h2>
                <ul className="flex flex-col gap-1">
                  {col.links.map((l) => (
                    <li key={l.href + l.label}>
                      <Link
                        href={l.href}
                        className="inline-flex min-h-9 items-center text-sm text-white/85 transition-colors hover:text-white hover:underline"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mx-auto grid max-w-[1560px] grid-cols-[minmax(0,1fr)] gap-8 border-t border-white/10 px-6 py-10 md:px-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <Suspense>
            <NewsletterForm className="max-w-xl" />
          </Suspense>
          <div className="flex flex-col gap-4 lg:items-end">
            <FooterInstall />
            <div className="flex flex-col gap-2 lg:items-end">
              <p className="text-xs text-white/60">Secure payments with</p>
              <ul className="flex flex-wrap gap-2" aria-label="Accepted payment methods">
                {PAYMENT_METHODS.map((m) => (
                  <li
                    key={m}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-white/85"
                  >
                    {m}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-[1560px] flex-col gap-4 border-t border-white/10 px-6 py-6 text-sm text-white/70 md:flex-row md:items-center md:justify-between md:px-10">
          <p>
            © {year} {brand.name}. All rights reserved.
          </p>
          <CookieSettingsButton className="text-left text-white/70 underline-offset-4 hover:text-white hover:underline" />
          <p className="font-display font-semibold text-gold-400">{brand.tagline}</p>
          <BackToTop />
        </div>
      </div>
    </footer>
  );
}
