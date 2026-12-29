import Link from "next/link";
import { ArrowUpRight, CircleCheck, CircleDashed, CircleX, Rocket } from "lucide-react";

import { BizPage, Panel } from "@/components/biz/biz-shell";
import { Badge } from "@/components/ui/badge";
import { siteUrl } from "@/lib/config/brand";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { dataReadiness, serviceReadiness, type DataCheck } from "@/server/config/readiness";

export const metadata = { title: "Launch readiness" };

type Status = "ok" | "todo" | "unknown";

function StatusIcon({ status }: { status: Status }) {
  if (status === "ok") return <CircleCheck className="size-5 shrink-0 text-success" aria-label="Done" />;
  if (status === "unknown") return <CircleDashed className="size-5 shrink-0 text-muted-foreground" aria-label="Can't check yet" />;
  return <CircleX className="size-5 shrink-0 text-danger" aria-label="To do" />;
}

const NEED_LABEL = { launch: "Needed for launch", recommended: "Recommended", optional: "Optional" } as const;

/**
 * PART C of the build prompt: what only JMS can supply. Each item links to where it is
 * filled in. Items the system can't verify (a lawyer's review, a colour sign-off) are
 * marked as manual and stay "to do" until ticked off in docs/launch-checklist.md.
 */
function partC(data: DataCheck[], services: ReturnType<typeof serviceReadiness>) {
  const byId = (id: string) => data.find((d) => d.id === id);
  const fromData = (id: string): Status => {
    const d = byId(id);
    return !d || d.ok === null ? "unknown" : d.ok ? "ok" : "todo";
  };
  const launchServicesReady = services.filter((s) => s.need === "launch").every((s) => s.ready);
  const whatsapp = services.find((s) => s.service === "Contact")?.ready ?? false;
  const domain = /^https:\/\/(www\.)?jmslogistics\.com\/?$/.test(siteUrl());
  return [
    { n: 1, label: "Brand colour sign-off (flyer blue and gold in use)", status: "todo" as Status, where: "Manual: confirm with JMS", href: null },
    { n: 2, label: "Logo files in SVG (colour and white)", status: "todo" as Status, where: "Manual: replace public/brand/*.svg", href: null },
    { n: 3, label: "WhatsApp number, support hours", status: (whatsapp ? "ok" : "todo") as Status, where: "NEXT_PUBLIC_CONTACT_WHATSAPP", href: null },
    { n: 4, label: "Launch corridors and cities", status: fromData("routes"), where: "Routes", href: "/admin/routes" },
    { n: 5, label: "Real rate cards per route and tier", status: fromData("routes"), where: "Routes → rate cards", href: "/admin/routes" },
    { n: 6, label: "Hub model and office addresses", status: fromData("offices"), where: "Offices and hubs", href: "/admin/settings/offices" },
    { n: 7, label: "Buy & Ship fee structure", status: fromData("buy-ship-fee"), where: "Compliance and fees", href: "/admin/settings/compliance" },
    { n: 8, label: "Licensed hero and page photography", status: fromData("cms"), where: "Hero slides", href: "/admin/cms/hero-slides" },
    { n: 9, label: "Real stats, partner logos and testimonials", status: fromData("cms"), where: "Placeholders", href: "/admin/placeholders" },
    { n: 10, label: "Payment, SMS and email provider keys", status: (launchServicesReady ? "ok" : "todo") as Status, where: "Environment variables (below)", href: "#services" },
    { n: 11, label: "Legal pages reviewed by a lawyer", status: "todo" as Status, where: "Manual: /legal/* pages", href: null },
    { n: 12, label: "Domain and DNS for jmslogistics.com", status: (domain ? "ok" : "todo") as Status, where: "NEXT_PUBLIC_SITE_URL + Vercel domains", href: null },
  ];
}

export default async function Page() {
  await requireStaffPage(["super_admin"]);
  const services = serviceReadiness();
  const data = await dataReadiness();
  const items = partC(data, services);
  const done = items.filter((i) => i.status === "ok").length;
  const launchMissing = services.filter((s) => s.need === "launch" && !s.ready).length;

  return (
    <BizPage
      icon={Rocket}
      eyebrow="Settings"
      title="Launch readiness"
      description="What still stands between this build and production: provider keys, database checks and the business facts only JMS can supply. Values are never shown here, only whether they are set."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Panel>
          <p className="text-sm text-muted-foreground">Client inputs (PART C)</p>
          <p className="font-display text-3xl font-bold">{done} / {items.length}</p>
        </Panel>
        <Panel>
          <p className="text-sm text-muted-foreground">Services missing launch keys</p>
          <p className="font-display text-3xl font-bold">{launchMissing}</p>
        </Panel>
        <Panel>
          <p className="text-sm text-muted-foreground">Database checks passing</p>
          <p className="font-display text-3xl font-bold">
            {data.filter((d) => d.ok).length} / {data.length}
          </p>
        </Panel>
      </div>

      <Panel title="Client inputs" description="PART C of the build brief. Manual items are ticked off in docs/launch-checklist.md.">
        <ol className="divide-y">
          {items.map((i) => (
            <li key={i.n} className="flex items-start gap-3 py-3">
              <StatusIcon status={i.status} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  <span className="font-mono text-muted-foreground">C{i.n}</span> {i.label}
                </p>
                <p className="text-xs text-muted-foreground">{i.where}</p>
              </div>
              {i.href ? (
                <Link href={i.href} className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 dark:text-highlight hover:underline">
                  Open <ArrowUpRight className="size-4" aria-hidden />
                </Link>
              ) : null}
            </li>
          ))}
        </ol>
      </Panel>

      <Panel id="services" title="Services and keys" description="Set these in Vercel → Project → Settings → Environment Variables (see docs/environment.md), then redeploy.">
        <ul className="divide-y">
          {services.map((s) => (
            <li key={s.service} className="flex flex-wrap items-start gap-3 py-3">
              <StatusIcon status={s.need === "optional" ? (s.enabled ? "ok" : "unknown") : s.ready ? "ok" : "todo"} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{s.service}</p>
                {s.missing.length ? (
                  <p className="font-mono text-xs break-all text-muted-foreground">Missing: {s.missing.join(", ")}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">{s.need === "optional" && !s.enabled ? "Off" : "Configured"}</p>
                )}
              </div>
              <Badge variant={s.need === "launch" ? "info" : "outline"}>{NEED_LABEL[s.need]}</Badge>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Database" description="Live checks against the production database.">
        <ul className="divide-y">
          {data.map((d) => (
            <li key={d.id} className="flex items-start gap-3 py-3">
              <StatusIcon status={d.ok === null ? "unknown" : d.ok ? "ok" : "todo"} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{d.label}</p>
                <p className="text-xs text-muted-foreground">{d.detail}</p>
              </div>
              {d.href ? (
                <Link href={d.href} className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 dark:text-highlight hover:underline">
                  Open <ArrowUpRight className="size-4" aria-hidden />
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      </Panel>
    </BizPage>
  );
}
