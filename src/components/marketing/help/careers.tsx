import Link from "next/link";
import { ArrowUpRight, Briefcase, MapPin } from "lucide-react";

import type { JobOpening } from "@/lib/content/schema";
import { careersRoleHref } from "@/lib/help/careers";
import { RichText } from "./rich-text";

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

/** Open roles as cards. Sample (placeholder) roles are labelled. */
export function RoleList({ roles }: { roles: JobOpening[] }) {
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-12 md:grid-cols-2">
      {roles.map((r) => (
        <li
          key={r.slug}
          className="group relative flex flex-col gap-3 border-t border-slate-900/20 pt-6 transition-colors hover:border-blue-500"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-blue-700">{r.team}</span>
          </div>
          <h3 className="font-display text-xl font-bold text-slate-900">
            <Link
              href={careersRoleHref(r.slug)}
              className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-blue-500"
            >
              {r.title}
            </Link>
          </h3>
          <p className="leading-relaxed text-slate-600">{r.summary}</p>
          <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-sm text-slate-600">
            <span className="flex items-center gap-1.5">
              <MapPin aria-hidden className="size-4" />
              <RichText text={r.location} />
            </span>
            <span className="flex items-center gap-1.5">
              <Briefcase aria-hidden className="size-4" />
              {r.employmentType}
            </span>
            <ArrowUpRight
              aria-hidden
              className="ml-auto size-5 text-blue-700 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
