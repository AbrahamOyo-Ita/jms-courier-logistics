import Link from "next/link";
import { BellRing, MessageCircle, MessageSquareText, Phone } from "lucide-react";

import { cn } from "@/lib/utils";
import { brand, isPlaceholder } from "@/lib/config/brand";
import { whatsappUrl } from "@/lib/marketing/contact";
import { EXCEPTIONS, MILESTONES, STATUS_META, type ExceptionStatus } from "@/lib/tracking/statuses";
import { STATUS_STYLE, StatusPill } from "@/components/ui/status-pill";
import { BlockSection, Callout, PlaceholderBadge } from "@/components/marketing/page/blocks";
import { Button } from "@/components/ui/button";

/**
 * Tracking explainer sections shared by /track and /track/[trackingId]. Every status
 * shown comes from src/lib/tracking/statuses.ts, the same list the timeline uses.
 */

/** What the customer can do when each exception appears. Advice only, no promises. */
const EXCEPTION_ADVICE: Record<ExceptionStatus, string> = {
  on_hold:
    "Nothing for you to do yet. Our team is sorting it out and will contact the sender or receiver if anything is needed.",
  customs_hold:
    "Customs may need an invoice, an ID or payment of duties. Check your email and SMS from JMS, then send what is asked so clearance can continue.",
  delivery_attempted:
    "The rider could not complete the delivery. Make sure someone can receive the parcel and that the phone number on the booking is reachable. We will try again or contact you.",
  address_issue:
    "We need a clearer address or a landmark. Reply to our message or call support with directions so the rider can find you.",
  damaged:
    "Damage was recorded at a scan point. Keep the packaging, take photos when it arrives and read our claims policy. Our claims team is already alerted.",
  returned_to_sender:
    "The parcel is going back to the sender, usually after failed delivery attempts or a refused delivery. The sender can contact support to arrange next steps.",
  cancelled:
    "The shipment was cancelled before it moved. Refunds, where due, follow our shipping policy. Contact support if you did not expect this.",
};

export function MilestoneExplainer({ id = "milestones", tone }: { id?: string; tone?: "light" | "white" | "dark" }) {
  const dark = tone === "dark";
  return (
    <BlockSection
      id={id}
      tone={tone}
      eyebrow="What each status means"
      title={`${MILESTONES.length} milestones, from booking to doorstep.`}
      highlight={["booking to doorstep"]}
      description="Every scan adds a new event to your timeline. Events are never edited or deleted: if something needs correcting, a new event explains why."
    >
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {MILESTONES.map((m, i) => {
          const meta = STATUS_META[m];
          const Icon = STATUS_STYLE[m].icon;
          return (
            <li
              key={m}
              className={cn(
                "flex flex-col gap-3 rounded-[24px] border p-6",
                dark ? "border-white/10 bg-white/5" : "border-slate-100 bg-white",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  className={cn(
                    "grid size-12 place-items-center rounded-2xl",
                    dark ? "bg-gold-500/15 text-gold-400" : "bg-accent text-blue-700",
                  )}
                >
                  <Icon aria-hidden className="size-6" />
                </span>
                <span
                  aria-hidden
                  className={cn("font-mono text-sm font-semibold", dark ? "text-gold-400" : "text-blue-700")}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className={cn("font-display text-lg font-bold", dark ? "text-white" : "text-slate-900")}>
                <span className="sr-only">Stage {i + 1}: </span>
                {meta.label}
              </h3>
              <p className={cn("leading-relaxed", dark ? "text-white/75" : "text-slate-600")}>{meta.description}</p>
              {m === "export_cleared" ? (
                <p className={cn("text-sm font-medium", dark ? "text-gold-400" : "text-blue-700")}>
                  International shipments only
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </BlockSection>
  );
}

export function ExceptionExplainer({ id = "exceptions", tone }: { id?: string; tone?: "light" | "white" | "dark" }) {
  return (
    <BlockSection
      id={id}
      tone={tone}
      eyebrow="When something needs attention"
      title="Exception statuses, explained."
      highlight={["explained"]}
      description="Exceptions can happen at any stage. They pause progress without losing your place, and our team is alerted every time one is recorded."
    >
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">
        {EXCEPTIONS.map((e) => (
          <li key={e} className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
            <StatusPill status={e} />
            <h3 className="font-display text-lg font-bold text-slate-900">{STATUS_META[e].description}</h3>
            <p className="leading-relaxed text-slate-600">
              <span className="font-semibold text-slate-900">What to do: </span>
              {EXCEPTION_ADVICE[e]}
            </p>
          </li>
        ))}
      </ul>
      <p className="text-slate-600">
        Something not right?{" "}
        <Link href="/legal/claims-policy" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
          Read the claims policy
        </Link>{" "}
        or{" "}
        <Link href="/contact" className="font-medium text-blue-700 underline dark:text-highlight underline-offset-4">
          contact support
        </Link>
        .
      </p>
    </BlockSection>
  );
}

/** Track by SMS, WhatsApp or phone. Numbers come from brand.contact; unknown ones are placeholders. */
export function TrackChannels({ id = "sms-whatsapp", tone = "white" }: { id?: string; tone?: "light" | "white" }) {
  const wa = whatsappUrl("Hello JMS, please track my parcel: JMS-");
  const phone = brand.contact.phone;
  const tel = `tel:${phone.replace(/[^\d+]/g, "")}`;
  return (
    <BlockSection
      id={id}
      tone={tone}
      eyebrow="No data? No problem"
      title="Track by SMS, WhatsApp or phone."
      highlight={["SMS, WhatsApp or phone"]}
      description="Not near a browser? Reach us on the channels you already use and have your tracking ID ready."
    >
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-3">
        <li className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
            <MessageSquareText aria-hidden className="size-6" />
          </span>
          <h3 className="font-display text-xl font-bold text-slate-900">SMS</h3>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-slate-600">
            <li>
              Text your tracking ID, for example <span className="font-mono text-slate-900">JMS-NG-NG-000431</span>.
            </li>
            <li>Send it to the JMS tracking number below.</li>
            <li>We reply with the latest status and city.</li>
          </ol>
          <PlaceholderBadge className="w-fit">[PLACEHOLDER: SMS tracking number or shortcode]</PlaceholderBadge>
          <p className="text-sm text-slate-600">
            Milestone SMS alerts are sent automatically to the phone numbers on the booking, based on notification
            settings.
          </p>
        </li>
        <li className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
            <MessageCircle aria-hidden className="size-6" />
          </span>
          <h3 className="font-display text-xl font-bold text-slate-900">WhatsApp</h3>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-slate-600">
            <li>Open a chat with JMS on WhatsApp.</li>
            <li>Send &ldquo;Track&rdquo; followed by your tracking ID.</li>
            <li>A member of the team replies with your update.</li>
          </ol>
          {wa ? (
            <Button asChild variant="primary" arrow className="w-fit">
              <a href={wa} target="_blank" rel="noopener noreferrer">
                Chat on WhatsApp
              </a>
            </Button>
          ) : (
            <PlaceholderBadge className="w-fit">[PLACEHOLDER: WhatsApp number]</PlaceholderBadge>
          )}
        </li>
        <li className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-slate-50 p-6">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
            <Phone aria-hidden className="size-6" />
          </span>
          <h3 className="font-display text-xl font-bold text-slate-900">Phone</h3>
          <p className="text-slate-600">
            Call our support line and give the agent your tracking ID. They see the same timeline you do.
          </p>
          {isPlaceholder(phone) ? (
            <PlaceholderBadge className="w-fit">[PLACEHOLDER: phone number]</PlaceholderBadge>
          ) : (
            <a
              href={tel}
              className="w-fit font-mono text-lg font-semibold text-blue-700 underline-offset-4 hover:underline"
            >
              {phone}
            </a>
          )}
          <p className="text-sm text-slate-600">
            Hours:{" "}
            {isPlaceholder(brand.contact.hours) ? (
              <PlaceholderBadge>[PLACEHOLDER: support hours]</PlaceholderBadge>
            ) : (
              brand.contact.hours
            )}
          </p>
        </li>
      </ul>
    </BlockSection>
  );
}

/** Honest summary of what the public page shows versus signed-in views. */
export function VisibilityTable() {
  const rows: [string, boolean, boolean][] = [
    ["Current status and last scan city", true, true],
    ["City-level timeline", true, true],
    ["Estimated delivery date", true, true],
    ["Pickup and delivery addresses", false, true],
    ["Rider name and contact while out for delivery", false, true],
    ["Live rider location", false, true],
    ["Proof of delivery photo, signature or code", false, true],
    ["Documents, invoices and claims", false, true],
  ];
  const cell = (yes: boolean) => (
    <span className={cn("font-medium", yes ? "text-[#0f6b32]" : "text-slate-600")}>{yes ? "Yes" : "No"}</span>
  );
  return (
    <div
      className="relative overflow-x-auto rounded-[24px] border border-slate-100 bg-white"
      tabIndex={0}
      role="region"
      aria-label="What each view shows"
    >
      <table className="w-full min-w-[560px] border-collapse text-left text-sm md:text-base">
        <caption className="sr-only">What the public tracking page shows compared with signed-in views</caption>
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50">
            <th scope="col" className="px-5 py-4 font-semibold text-slate-900">
              Detail
            </th>
            <th scope="col" className="px-5 py-4 font-semibold text-slate-900">
              Public tracking
            </th>
            <th scope="col" className="px-5 py-4 font-semibold text-slate-900">
              Signed in as sender, receiver or merchant
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, pub, signed]) => (
            <tr key={label} className="border-b border-slate-100 last:border-0">
              <th scope="row" className="px-5 py-4 font-medium text-slate-900">
                {label}
              </th>
              <td className="px-5 py-4">{cell(pub)}</td>
              <td className="px-5 py-4">{cell(signed)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PushNote() {
  return (
    <Callout title="About push notifications on iPhone">
      <span className="inline-flex items-start gap-2">
        <BellRing aria-hidden className="mt-1 size-4 shrink-0 text-blue-700" />
        iPhones only deliver push notifications to web apps added to the Home Screen (iOS 16.4 or later). Open this site
        in Safari, tap Share, then &ldquo;Add to Home Screen&rdquo;, and allow notifications when JMS asks.
      </span>
    </Callout>
  );
}
