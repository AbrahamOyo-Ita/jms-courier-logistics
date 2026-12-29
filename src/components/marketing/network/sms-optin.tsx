import { BellRing } from "lucide-react";

import { Section } from "@/components/marketing/section";
import { PlaceholderBadge } from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";

/**
 * "Get updates by SMS" for receivers. UI stub only: phone OTP verification arrives with
 * Phase 2 (auth) and milestone SMS with Phase 4 (notifications). The controls are
 * disabled so nothing pretends to send a code.
 */
export function SmsOptIn({ trackingId }: { trackingId: string }) {
  return (
    <Section id="sms-updates" labelledBy="sms-updates-heading" tone="dark">
      <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-4">
          <span className="grid size-12 place-items-center rounded-2xl bg-gold-500/15 text-gold-400">
            <BellRing aria-hidden className="size-6" />
          </span>
          <h2 id="sms-updates-heading" className="text-display font-extrabold text-balance">
            Receiving this parcel? <span className="text-gold-400">Get updates by SMS.</span>
          </h2>
          <p className="text-lg leading-relaxed text-white/80">
            Add your phone number and confirm it with a one-time code. We&apos;ll text you at each milestone for{" "}
            <span className="font-mono text-white">{trackingId}</span>, including when the rider is on the way.
          </p>
          <PlaceholderBadge className="w-fit">
            [PLACEHOLDER: receiver SMS opt-in. OTP arrives with Phase 2, milestone SMS with Phase 4 notifications]
          </PlaceholderBadge>
        </div>
        <form
          aria-labelledby="sms-updates-heading"
          aria-describedby="sms-updates-status"
          className="flex flex-col gap-4 rounded-[24px] border border-white/10 bg-white/5 p-6"
        >
          <fieldset disabled className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="sms-phone" className="text-sm font-medium text-white">
                Your phone number
              </label>
              <input
                id="sms-phone"
                type="tel"
                inputMode="tel"
                placeholder="+234 800 000 0000"
                className="h-12 rounded-xl border border-white/20 bg-white/10 px-3.5 text-white placeholder:text-white/60 disabled:cursor-not-allowed"
              />
            </div>
            <Button type="button" variant="gold" className="w-full sm:w-fit" disabled>
              Send me a code
            </Button>
          </fieldset>
          <p id="sms-updates-status" className="text-sm text-white/80">
            Not available yet. SMS sign-up with a one-time code is coming soon. Until then, the sender can share this
            tracking page with you, or you can call us for an update.
          </p>
        </form>
      </div>
    </Section>
  );
}
