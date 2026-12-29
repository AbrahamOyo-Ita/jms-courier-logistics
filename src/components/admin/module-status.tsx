import Link from "next/link";
import { ArrowUpRight, CircleDashed, type LucideIcon } from "lucide-react";

export function ModuleStatus({ title, description, detail, icon: Icon, links }: {
  title: string; description: string; detail: string; icon: LucideIcon;
  links: { href: string; label: string }[];
}) {
  return <div className="mx-auto max-w-5xl space-y-5"><header className="relative overflow-hidden rounded-[28px] bg-[#071c45] p-7 text-white"><div className="absolute -right-16 -top-24 size-72 rounded-full bg-blue-500/20 blur-3xl"/><div className="relative"><span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-[#efc273]"><Icon className="size-6"/></span><h2 className="font-display text-3xl font-bold">{title}</h2><p className="mt-2 text-sm text-[#c2d0ed]">{description}</p></div></header><div className="rounded-[24px] border bg-card p-6 shadow-sm sm:p-8"><span className="grid size-12 place-items-center rounded-2xl bg-muted text-blue-700 dark:text-highlight"><CircleDashed className="size-6"/></span><h3 className="mt-5 font-display text-xl font-bold">Data connection needed</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{detail}</p>{links.length > 0 && <div className="mt-6 flex flex-wrap gap-2">{links.map(link => <Link key={link.href} href={link.href} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-4 text-sm font-semibold text-blue-700 dark:text-highlight hover:bg-muted">{link.label}<ArrowUpRight className="size-4"/></Link>)}</div>}</div></div>;
}
