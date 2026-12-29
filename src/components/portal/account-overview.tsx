import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

export type AccountLink = { href: string; label: string; description: string; icon: LucideIcon };

/** Read-only profile details plus links to the screens where each setting is changed. */
export function AccountOverview({
  title,
  details,
  links,
  children,
}: {
  title: string;
  details: { label: string; value: React.ReactNode }[];
  links: AccountLink[];
  children?: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-10">
      <section className="rounded-[24px] border bg-card p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold">{title}</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          {details.map((d) => (
            <div key={d.label}>
              <dt className="text-muted-foreground">{d.label}</dt>
              <dd className="mt-1 font-semibold break-words">{d.value}</dd>
            </div>
          ))}
        </dl>
      </section>
      {children}
      <nav aria-label="Account settings" className="overflow-hidden rounded-[24px] border bg-card">
        <ul className="divide-y">
          {links.map(({ href, label, description, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex items-center gap-4 p-4 hover:bg-slate-50 focus-visible:bg-slate-50 sm:p-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{label}</span>
                  <span className="block text-sm text-muted-foreground">{description}</span>
                </span>
                <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
