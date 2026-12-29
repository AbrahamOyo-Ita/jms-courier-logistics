import { CalendarDays, MailCheck, ShieldCheck } from "lucide-react";

import { Section } from "@/components/marketing/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { NewsletterForm } from "@/components/marketing/layout/newsletter-form";

/** Newsletter sign-up on navy, reusing the footer's form (same server action and validation). */
export function NewsletterSection({ id = "newsletter" }: { id?: string }) {
  return (
    <Section id={id} labelledBy={`${id}-heading`} tone="dark">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-6">
          <SectionHeading
            headingId={`${id}-heading`}
            tone="dark"
            eyebrow="Newsletter"
            title="Shipping tips in your inbox, once a month."
            highlight={["once a month"]}
            description="New guides, route launches and practical advice for sending at home and abroad."
          />
          <ul className="flex flex-col gap-3 text-white/85">
            {[
              { icon: CalendarDays, text: "About one email a month. No daily blasts." },
              { icon: MailCheck, text: "Practical guides first, news second." },
              { icon: ShieldCheck, text: "We never sell your email. Unsubscribe with one click." },
            ].map((b) => (
              <li key={b.text} className="flex gap-3">
                <b.icon aria-hidden className="mt-0.5 size-5 shrink-0 text-gold-400" />
                {b.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[24px] border border-white/10 bg-white/5 p-6 md:p-8">
          <NewsletterForm />
        </div>
      </div>
    </Section>
  );
}
