import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { CMS_COLLECTIONS } from "@/lib/cms/collections";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { adminConfigured } from "@/server/auth/availability";
import { adminDb } from "@/server/db";

export const metadata = { title: "Lists" };

const LISTS = CMS_COLLECTIONS.filter((c) => c.group === "content" && c.key !== "careers");
const ELSEWHERE = [
  { href: "/admin/careers", label: "Job openings", body: "What JMS is hiring for." },
  { href: "/admin/pricing", label: "Prices customers see", body: "The price list, the sample box and route prices." },
  { href: "/admin/settings/offices", label: "Offices and hubs", body: "Addresses, opening hours and map pins." },
  { href: "/admin/live-map", label: "Coverage map", body: "What the map on the home page shows." },
  {
    href: "/admin/settings/prohibited-items",
    label: "Prohibited items",
    body: "What bookings block or send for review.",
  },
  { href: "/admin/placeholders", label: "Missing facts", body: "Details JMS still has to confirm." },
];

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const live = session.kind === "user" && adminConfigured();
  const counts = await Promise.all(
    LISTS.map(async (c) => {
      if (!live) return null;
      const { error, count } = await adminDb().from(c.table).select("*", { count: "exact", head: true });
      return error ? null : (count ?? 0);
    }),
  );
  return (
    <>
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {LISTS.map((c, i) => (
          <Row
            key={c.key}
            href={`/admin/cms/${c.key}`}
            label={c.label}
            body={
              counts[i] == null
                ? c.description
                : counts[i] === 0
                  ? "Showing the content the site launched with"
                  : `${counts[i]} ${counts[i] === 1 ? "item" : "items"}`
            }
          />
        ))}
      </ul>
      <section aria-labelledby="elsewhere" className="space-y-3">
        <h3 id="elsewhere" className="font-display text-lg font-bold">
          Managed on their own screens
        </h3>
        <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ELSEWHERE.map((x) => (
            <Row key={x.href} {...x} />
          ))}
        </ul>
      </section>
    </>
  );
}

function Row({ href, label, body }: { href: string; label: string; body: string }) {
  return (
    <li>
      <Link
        href={href}
        className="group flex h-full items-center gap-3 rounded-2xl border bg-card px-5 py-4 transition-colors hover:border-blue-500/50"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{label}</span>
          <span className="line-clamp-2 block text-xs text-muted-foreground">{body}</span>
        </span>
        <ArrowRight
          aria-hidden
          className="size-4 shrink-0 text-blue-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none dark:text-highlight"
        />
      </Link>
    </li>
  );
}
