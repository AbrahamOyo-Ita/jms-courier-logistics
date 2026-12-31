import * as React from "react";
import { ArrowUpRight, Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { NIGERIA_STATES, projectLngLat } from "@/content/geo/west-africa";
import type { City, Office } from "@/lib/network/types";
import { SentObject } from "@/components/marketing/services/iso";
import { OfficePin } from "./office-pin";

/**
 * Ways to reach JMS. Each panel shows the channel itself: a ringing phone, a chat, an
 * envelope and the office on its map. The whole panel is the link.
 */
export function ContactChannels({
  phone,
  email,
  whatsapp,
  office,
  city,
}: {
  phone: string;
  email: string;
  /** wa.me link, or null while there is no confirmed number. */
  whatsapp: string | null;
  office?: Office;
  city?: City;
}) {
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:gap-4 lg:auto-rows-[minmax(clamp(228px,29svh,290px),auto)] lg:grid-cols-12">
      <Panel
        className="bg-blue-700 text-white lg:col-span-7"
        href={`tel:${phone.replace(/[^\d+]/g, "")}`}
        name="Phone"
        text="For urgent delivery questions and quick quotes."
        action="Call now"
        button="bg-gold-500 text-navy-950"
        value={phone}
        valueClass="text-[clamp(1.75rem,3.6vw,3.25rem)]"
        art={
          <>
            <svg
              viewBox="0 0 400 400"
              aria-hidden
              className="absolute -right-24 -bottom-32 -z-10 w-[380px] sm:-right-10 lg:-top-16 lg:-right-6 lg:bottom-auto"
            >
              {[80, 125, 170].map((r) => (
                <circle key={r} cx={200} cy={200} r={r} className="ring-out fill-none stroke-white" opacity={0.22} />
              ))}
            </svg>
            <SentObject
              icon="smartphone"
              a="gold"
              b="white"
              className="absolute right-[-14px] bottom-[-16px] -z-10 w-[118px] sm:right-6 sm:w-[190px] lg:top-3 lg:right-8 lg:bottom-auto lg:w-[250px]"
            />
          </>
        }
      />

      <Panel
        className="bg-[#E4ECFF] text-slate-900 lg:col-span-5"
        href={whatsapp ?? "#contact-form"}
        external={Boolean(whatsapp)}
        name={whatsapp ? "WhatsApp" : "Message"}
        text={
          whatsapp
            ? "Chat with the team and share photos or documents."
            : "Write to us here on the site and we'll get back to you."
        }
        textClass="sm:max-w-[24ch]"
        action={whatsapp ? "Start a chat" : "Send a message"}
        button="bg-blue-700 text-white"
        art={
          <div
            aria-hidden
            className="absolute top-6 right-5 -z-10 hidden w-[210px] flex-col gap-2.5 text-[13px] font-medium sm:flex lg:max-xl:hidden xl:right-7 xl:w-[236px]"
          >
            <p className="chat-in w-fit max-w-[88%] self-end rounded-2xl rounded-br-md bg-blue-700 px-3.5 py-2.5 text-white">
              Hi, where is my parcel?
            </p>
            <p className="chat-in w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-slate-900 shadow-sm [animation-delay:350ms]">
              It&apos;s with your rider now.
            </p>
            <p className="chat-in flex w-fit items-center gap-2 rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-slate-900 shadow-sm [animation-delay:700ms]">
              <span className="grid size-5 place-items-center rounded-full bg-gold-400 text-navy-950">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
              Out for delivery
            </p>
          </div>
        }
      />

      <Panel
        className="bg-gold-400 text-navy-950 lg:col-span-5"
        href={`mailto:${email}`}
        name="Email"
        text="For detailed questions, documents and business enquiries."
        action="Write an email"
        button="bg-navy-950 text-white"
        value={email}
        valueClass="break-words text-[clamp(1.125rem,1.7vw,1.5rem)]"
        art={
          <SentObject
            icon="file-text"
            a="blue"
            b="white"
            className="absolute right-[-22px] bottom-[-18px] -z-10 w-[150px] sm:right-2 sm:bottom-2 sm:w-[180px] lg:right-1 lg:bottom-0 lg:w-[188px]"
          />
        }
      />

      <Panel
        className="bg-navy-950 text-white lg:col-span-7"
        href="#office"
        name="Visit"
        text="Drop off a parcel or meet the team in person."
        textClass="max-w-[21ch] sm:max-w-[31ch]"
        action="See our office"
        button="bg-white text-navy-950"
        value={office?.address}
        valueClass="max-w-[17ch] text-[clamp(1.125rem,1.6vw,1.5rem)] sm:max-w-[22ch]"
        art={office ? <OfficeCorner office={office} city={city} /> : null}
      />
    </ul>
  );
}

function Panel({
  className,
  href,
  external,
  name,
  text,
  textClass,
  action,
  button,
  value,
  valueClass,
  art,
}: {
  className: string;
  href: string;
  external?: boolean;
  name: string;
  text: string;
  textClass?: string;
  action: string;
  button: string;
  value?: string;
  valueClass?: string;
  art: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        "group relative isolate flex min-h-[208px] flex-col gap-2 overflow-hidden rounded-[28px] p-6 md:p-7",
        className,
      )}
    >
      {art}
      <h3 className="font-display text-xl font-bold">{name}</h3>
      <p className={cn("max-w-[31ch] text-[15px] leading-relaxed opacity-85", textClass)}>{text}</p>
      {value ? (
        <p className={cn("mt-1 font-display leading-[1.1] font-extrabold tracking-[-0.03em]", valueClass)}>{value}</p>
      ) : null}
      <a
        href={href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className={cn(
          "mt-auto inline-flex h-12 w-fit items-center gap-3 rounded-full pr-2 pl-5 text-[15px] font-semibold outline-none after:absolute after:inset-0 after:rounded-[28px] focus-visible:after:ring-4 focus-visible:after:ring-blue-500 focus-visible:after:ring-inset",
          button,
        )}
      >
        {action}
        <span className="grid size-8 place-items-center rounded-full bg-white text-blue-700 ring-1 ring-navy-950/10 transition-transform duration-300 group-hover:rotate-45 motion-reduce:transition-none">
          <ArrowUpRight aria-hidden className="size-4" />
        </span>
      </a>
    </li>
  );
}

/** The office's own corner of the map, close up. */
function OfficeCorner({ office, city }: { office: Office; city?: City }) {
  const [x, y] = projectLngLat(office.lng, office.lat);
  const [w, h] = [300, 215];
  const near = NIGERIA_STATES.filter((s) => Math.abs(s.c[0] - x) < w * 0.62 && Math.abs(s.c[1] - y) < h * 0.95);
  return (
    <svg
      viewBox={`${x - w * 0.6} ${y - h * 0.72} ${w} ${h}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
      className="absolute inset-y-0 right-0 -z-10 h-full w-[52%] [mask-image:linear-gradient(90deg,transparent,#000_46%)] sm:w-[62%]"
    >
      {near.map((s) => (
        <path
          key={s.iso}
          d={s.d}
          className={cn("stroke-navy-950", s.iso === city?.regionIso ? "fill-gold-400" : "fill-blue-700")}
          strokeWidth={1.4}
        />
      ))}
      <g transform={`translate(${x} ${y})`}>
        <OfficePin size={0.72} />
      </g>
    </svg>
  );
}
