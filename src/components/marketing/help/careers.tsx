import Link from "next/link";
import { ArrowUpRight, Banknote, Briefcase, CalendarClock, MapPin } from "lucide-react";

import type { JobOpening } from "@/lib/content/schema";
import { careersRoleHref } from "@/lib/help/careers";

export const HIRING_STEPS = [
  {
    title: "Apply by email",
    body: "Send your CV and a short note about why the role suits you, with the role in the subject line.",
  },
  {
    title: "Application review",
    body: "The hiring team reads every application against the requirements in the advert.",
  },
  {
    title: "Interviews",
    body: "A conversation with the hiring team about your experience and the role. The number of stages depends on the role.",
  },
  {
    title: "Offer and onboarding",
    body: "If it is a match, you receive a written offer setting out the role, pay and start date.",
  },
];

const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** Open roles, one row each. The whole row opens the role. */
export function RoleList({ roles }: { roles: JobOpening[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3">
      {roles.map((r) => (
        <li
          key={r.slug}
          className="group relative grid grid-cols-1 items-center gap-x-10 gap-y-5 rounded-[28px] bg-accent p-6 text-slate-900 transition-colors duration-300 hover:bg-navy-950 hover:text-white has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-blue-500 sm:p-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]"
        >
          <div>
            <p className="text-sm font-semibold text-blue-700 transition-colors duration-300 group-hover:text-gold-400">
              {r.team}
            </p>
            <h3 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.02em]">
              <Link href={careersRoleHref(r.slug)} className="outline-none after:absolute after:inset-0">
                {r.title}
              </Link>
            </h3>
            <p className="mt-2 line-clamp-2 leading-relaxed text-slate-600 transition-colors duration-300 group-hover:text-white/75">
              {r.summary}
            </p>
          </div>
          <ul className="flex flex-col gap-2 text-[15px]">
            {[
              { icon: MapPin, text: r.workMode === "remote" ? `${r.location}, from home` : r.location },
              {
                icon: Briefcase,
                text: r.openings > 1 ? `${r.employmentType}, ${r.openings} places` : r.employmentType,
              },
              ...(r.salary ? [{ icon: Banknote, text: r.salary }] : []),
              ...(r.closesAt ? [{ icon: CalendarClock, text: `Apply by ${day.format(new Date(r.closesAt))}` }] : []),
            ].map((x, i) => (
              <li key={i} className="flex items-center gap-2.5">
                <x.icon
                  aria-hidden
                  className="size-[18px] shrink-0 text-blue-700 transition-colors duration-300 group-hover:text-gold-400"
                />
                {x.text}
              </li>
            ))}
          </ul>
          <span className="grid size-12 place-items-center rounded-full bg-blue-700 text-white transition-colors duration-300 group-hover:bg-gold-400 group-hover:text-navy-950 max-lg:hidden">
            <ArrowUpRight aria-hidden className="size-5" />
          </span>
        </li>
      ))}
    </ul>
  );
}
