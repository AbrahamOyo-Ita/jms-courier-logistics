import Link from "next/link";
import { Mail, MessageCircle, MessagesSquare, Phone, Ticket, type LucideIcon } from "lucide-react";

import { brand } from "@/lib/config/brand";
import { whatsappUrl } from "@/lib/marketing/contact";
import { BlockSection, PlaceholderBadge } from "@/components/marketing/page/blocks";

type Option = {
  icon: LucideIcon;
  title: string;
  body: string;
  /** Visible contact value or call to action. */
  action: { kind: "link"; href: string; label: string; external?: boolean } | { kind: "placeholder"; label: string };
};

function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function contactOptions(): Option[] {
  const wa = whatsappUrl("Hello JMS, I need help with a shipment.");
  return [
    {
      icon: Phone,
      title: "Call us",
      body: "Best for urgent delivery issues. Have your tracking ID ready.",
      action: { kind: "link", href: telHref(brand.contact.phone), label: brand.contact.phone },
    },
    {
      icon: Mail,
      title: "Email",
      body: "Best for documents, receipts and anything that needs a written record.",
      action: { kind: "link", href: `mailto:${brand.contact.email}`, label: brand.contact.email },
    },
    {
      icon: MessageCircle,
      title: "WhatsApp",
      body: "Chat with the support team from your phone.",
      action: wa
        ? { kind: "link", href: wa, label: "Open WhatsApp", external: true }
        : { kind: "placeholder", label: "[PLACEHOLDER: WhatsApp support number]" },
    },
    {
      icon: MessagesSquare,
      title: "Live chat",
      body: "Chat with an agent from the website and the app.",
      action: { kind: "placeholder", label: "[PLACEHOLDER: live chat, coming soon]" },
    },
    {
      icon: Ticket,
      title: "Open a ticket",
      body: "Send the details through the contact form and we reply by email with a reference.",
      action: { kind: "link", href: "/contact", label: "Go to the contact form" },
    },
  ];
}

/** Support contact channels (phone and email from brand.contact; WhatsApp and live chat placeholders). */
export function ContactOptions({
  id = "contact-options",
  tone,
  title = "Talk to a real person.",
}: {
  id?: string;
  tone?: "light" | "white" | "dark";
  title?: string;
}) {
  return (
    <BlockSection
      id={id}
      tone={tone}
      eyebrow="Contact support"
      title={title}
      highlight={["real person"]}
      description="Can't find the answer? Reach the JMS support team the way that suits you. Have your tracking ID ready so we can help faster."
    >
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {contactOptions().map((o) => (
          <li key={o.title} className="flex flex-col gap-3 rounded-[24px] border border-slate-100 bg-white p-6">
            <span className="grid size-12 place-items-center rounded-2xl bg-accent text-blue-700">
              <o.icon aria-hidden className="size-6" />
            </span>
            <h3 className="font-display text-lg font-bold text-slate-900">{o.title}</h3>
            <p className="leading-relaxed text-slate-600">{o.body}</p>
            <div className="mt-auto pt-1">
              {o.action.kind === "placeholder" ? (
                <PlaceholderBadge>{o.action.label}</PlaceholderBadge>
              ) : o.action.href.startsWith("/") ? (
                <Link
                  href={o.action.href}
                  className="font-medium break-words text-highlight underline underline-offset-4"
                >
                  {o.action.label}
                </Link>
              ) : (
                <a
                  href={o.action.href}
                  className="font-medium break-words text-highlight underline underline-offset-4"
                  {...(o.action.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                >
                  {o.action.label}
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </BlockSection>
  );
}
