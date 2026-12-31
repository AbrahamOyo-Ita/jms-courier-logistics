import { ArrowUpFromLine, Hand, Layers2, Plane, Ship, Truck, Umbrella, Weight, type LucideIcon } from "lucide-react";

import {
  HANDLING_MARKS,
  HANDOVERS,
  piecesText,
  serviceName,
  ticketCells,
  travelsBy,
  type HandlingMark,
  type Ticket,
  type TicketParty,
} from "@/lib/labels/ticket";
import { TIER_META } from "@/lib/network/types";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/brand/logo";

export const MARK_ICONS: Record<HandlingMark, LucideIcon> = {
  keep_dry: Umbrella,
  this_way_up: ArrowUpFromLine,
  handle_with_care: Hand,
  heavy: Weight,
  do_not_stack: Layers2,
};

/**
 * The JMS ticket on screen: what a hub, a rider and the receiver each need, plus the stub.
 * The printed one (server/documents/labels.tsx) has the same layout. Always light: it is paper.
 */
export function ShippingTicket({
  ticket,
  qr,
  className,
}: {
  ticket: Ticket;
  /** SVG of the code that opens tracking. Only a booking has one. */
  qr?: string | null;
  className?: string;
}) {
  const mode = ticket.tier ? TIER_META[ticket.tier].mode : "road";
  const Vehicle = mode === "air" ? Plane : mode === "sea" ? Ship : Truck;
  return (
    <div
      className={cn(
        "relative rounded-[22px] bg-white text-left text-slate-900 shadow-lift ring-1 ring-slate-900/10",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4 px-5 pt-6 pb-4 sm:px-6">
        <Logo className="h-9" />
        <div className="text-right">
          <p className="font-display text-2xl leading-none font-extrabold tracking-[-0.03em] text-blue-700">
            {serviceName(ticket.tier)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {travelsBy(ticket.tier)}, {piecesText(ticket.pieces)}
          </p>
        </div>
      </div>

      {/* The route, on the site's own curve. */}
      <div className="relative bg-blue-700 px-5 pt-5 pb-5 text-white sm:px-6">
        <svg
          aria-hidden
          viewBox="0 0 100 10"
          preserveAspectRatio="none"
          className="absolute inset-x-[24%] top-5 h-9 w-[52%] overflow-visible"
        >
          <path
            d="M0 10Q50 -10 100 10"
            fill="none"
            stroke="var(--gold-400)"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span
          aria-hidden
          className="absolute top-2.5 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full bg-gold-500 text-navy-950"
        >
          <Vehicle className="size-4.5" />
        </span>
        <div className="grid grid-cols-2 gap-6 pt-8">
          <Party title="From" party={ticket.from} />
          <Party title="To" party={ticket.to} end />
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-5 px-5 py-5 sm:px-6">
        <dl className="grid grid-cols-2 gap-x-5 gap-y-3.5 sm:grid-cols-3">
          {ticketCells(ticket).map(({ term, value }) => (
            <div key={term} className="min-w-0">
              <dt className="text-xs text-slate-600">{term}</dt>
              <dd className="text-[15px] leading-snug font-semibold break-words">{value || "–"}</dd>
            </div>
          ))}
        </dl>
        {qr && ticket.trackingId ? (
          <div className="flex flex-col items-center gap-1.5">
            <div
              role="img"
              aria-label={`QR code that opens tracking for ${ticket.trackingId}`}
              className="size-[88px] sm:size-[104px] [&_svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qr }}
            />
            <p className="text-xs text-slate-600">Scan to track</p>
          </div>
        ) : null}
      </div>

      {ticket.marks.length ? (
        <ul className="mx-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-900/10 py-3.5 text-sm font-medium sm:mx-6">
          {ticket.marks.map((mark) => {
            const Icon = MARK_ICONS[mark];
            return (
              <li key={mark} className="flex items-center gap-2">
                <Icon aria-hidden strokeWidth={1.75} className="size-4.5 text-blue-700" />
                {HANDLING_MARKS[mark]}
              </li>
            );
          })}
        </ul>
      ) : null}

      {/* The tear-off: a dotted line with a notch at each end. */}
      <div aria-hidden className="relative h-0 border-t-2 border-dashed border-slate-900/20">
        <span className="absolute -top-[11px] -left-[11px] size-[22px] rounded-full bg-[var(--ticket-behind,white)] shadow-[inset_-1px_0_0_rgb(17_24_39/0.12)]" />
        <span className="absolute -top-[11px] -right-[11px] size-[22px] rounded-full bg-[var(--ticket-behind,white)] shadow-[inset_1px_0_0_rgb(17_24_39/0.12)]" />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 rounded-b-[22px] bg-gold-100 px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs text-slate-600">Tracking ID</p>
          {ticket.trackingId ? (
            <p className="font-mono text-lg font-semibold tracking-tight sm:text-xl">{ticket.trackingId}</p>
          ) : (
            <p className="mt-1 w-52 border-b-2 border-slate-900/40 pb-1 text-sm text-slate-600">Write in once booked</p>
          )}
        </div>
        <ol aria-label="Handovers" className="flex items-center gap-2.5 text-xs font-medium whitespace-nowrap text-slate-900 sm:gap-1.5">
          {HANDOVERS.map((step, i) => (
            <li key={step} className="flex items-center gap-1.5">
              {i ? <span aria-hidden className="hidden h-px w-3 bg-slate-900/40 sm:block" /> : null}
              <span className="flex items-center gap-1">
                <span aria-hidden className="size-3.5 rounded border border-slate-900/50" />
                {step}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Party({ title, party, end = false }: { title: string; party: TicketParty; end?: boolean }) {
  return (
    <div className={cn("min-w-0", end && "text-right")}>
      <p className="text-xs text-white/80">{title}</p>
      <p
        className={cn(
          "font-display leading-none font-extrabold tracking-[-0.04em] break-words",
          party.city.length > 11 ? "text-xl sm:text-2xl" : "text-3xl sm:text-4xl",
        )}
      >
        {party.city || "–"}
      </p>
      <p className="mt-1.5 text-sm font-medium break-words text-white/90">{party.name}</p>
      {party.address ? <p className="text-[13px] leading-snug break-words text-white/80">{party.address}</p> : null}
      {party.phone ? <p className="mt-0.5 font-mono text-[13px] text-white/90">{party.phone}</p> : null}
    </div>
  );
}
