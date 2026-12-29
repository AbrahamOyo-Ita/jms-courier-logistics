import Link from "next/link";
import {
  BadgeCheck,
  Bike,
  CalendarClock,
  Check,
  CircleAlert,
  Clock3,
  LifeBuoy,
  PackageCheck,
  PackageOpen,
  PackagePlus,
  Phone,
  Plane,
  ScanLine,
  ShieldCheck,
  Truck,
  Warehouse,
} from "lucide-react";

import { cityLabel } from "@/components/dashboard/city";
import { Gauge, PillBars, TrendLine } from "@/components/dashboard/charts";
import {
  DashAction,
  DashCard,
  DashHead,
  DashSection,
  JourneyStrip,
  PersonDisc,
  Quiet,
  StatRail,
  WorkList,
  type WorkRow,
} from "@/components/dashboard/kit";
import { ShipmentTable } from "@/components/dashboard/shipment-table";
import { formatMoney } from "@/lib/pricing/engine";
import { cn } from "@/lib/utils";
import type { DashboardExtras } from "@/server/admin/dashboard-extras";
import type { AdminShipment } from "@/server/admin/operations";
import type { ShipmentStatus } from "@/lib/tracking/statuses";

export type OperationsData = {
  todayBookings: number;
  weekly: { label: string; count: number }[];
  byStatus: Record<ShipmentStatus, number>;
  exceptionCount: number;
  slaBreaches: number;
  pendingApprovals: number;
  revenueToday: { NGN: number; GHS: number };
  recent: AdminShipment[];
};

const NOT_LOADED = "This didn't load. Refresh the page to try again.";

export function OperationsDashboard({
  data,
  extras,
  scope,
  name,
  preview,
  pages,
}: {
  data: OperationsData | null;
  extras: DashboardExtras | null;
  scope: string;
  name: string | null;
  preview: boolean;
  /** Admin pages this person can open; cards only link to those. */
  pages: string[];
}) {
  const open = (href: string) => (pages.includes(href) ? href : undefined);
  const s = data?.byStatus;
  const all = s ? Object.values(s).reduce((a, b) => a + b, 0) : 0;
  const active = s ? all - s.delivered - s.cancelled - s.returned_to_sender : 0;
  const late = Math.min(data?.slaBreaches ?? 0, active);
  const weekTotal = data?.weekly.reduce((n, d) => n + d.count, 0) ?? 0;
  const dash = "–";
  const week = extras?.arrivals?.week ?? null;
  const weekPeak = Math.max(1, ...(week?.map((d) => d.count) ?? []));

  const work: (WorkRow & { show: boolean })[] = [
    {
      href: "/admin/exceptions",
      label: "Parcels held up",
      icon: CircleAlert,
      count: data?.exceptionCount ?? null,
      show: true,
    },
    {
      href: "/admin/shipments",
      label: "Past their due date",
      icon: Clock3,
      count: data?.slaBreaches ?? null,
      show: true,
    },
    {
      href: "/admin/partners",
      label: "Applications to review",
      icon: BadgeCheck,
      count: data?.pendingApprovals ?? null,
      show: true,
    },
    {
      href: "/admin/support",
      label: "Open support tickets",
      icon: LifeBuoy,
      count: extras?.openTickets ?? null,
      show: true,
    },
  ].filter((w) => open(w.href));

  return (
    <div className="mx-auto max-w-[1480px] space-y-7 pb-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_310px] xl:gap-0">
        <div className="min-w-0 space-y-5 xl:border-r xl:pr-6">
          <DashHead
            title={name ? `Welcome back, ${name}` : "Welcome back"}
            description={`Here's what is moving today. Showing: ${scope}.`}
            actions={
              <>
                {open("/admin/hub") ? (
                  <DashAction href="/admin/hub" icon={ScanLine}>
                    Hub check-in
                  </DashAction>
                ) : null}
                {open("/admin/shipments") ? (
                  <DashAction href="/admin/shipments" tone="primary">
                    All shipments
                  </DashAction>
                ) : null}
              </>
            }
          />

          {preview ? (
            <div role="status" className="rounded-2xl bg-gold-100 px-5 py-4 text-sm text-[#6b3f00]">
              Sign in with a staff account to see live figures. This preview shows no sample numbers.
            </div>
          ) : null}

          {!data && !preview ? (
            <div role="status" className="rounded-2xl bg-gold-100 px-5 py-4 text-sm text-[#6b3f00]">
              Your account has no office or country assigned yet, so there are no figures to show. Ask a super admin to
              assign one.
            </div>
          ) : null}

          <StatRail
            stats={[
              {
                label: "In network",
                value: data ? active : dash,
                note: "Not yet delivered",
                href: open("/admin/shipments"),
              },
              {
                label: "New today",
                value: data?.todayBookings ?? dash,
                note: "Since midnight UTC",
                href: open("/admin/shipments"),
              },
              { label: "Delivered", value: s?.delivered ?? dash, note: "All time", href: open("/admin/shipments") },
              {
                label: "Held up",
                value: data?.exceptionCount ?? dash,
                note: "Waiting for a decision",
                href: open("/admin/exceptions"),
                alert: Boolean(data?.exceptionCount),
              },
              {
                label: "Paid today",
                value: data ? (
                  <span className="text-2xl">{formatMoney(data.revenueToday.NGN, "NGN", { compact: true })}</span>
                ) : (
                  dash
                ),
                note: data
                  ? `and ${formatMoney(data.revenueToday.GHS, "GHS", { compact: true })} in Ghana`
                  : "Verified payments",
                href: open("/admin/finance"),
              },
            ]}
          />

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
            <DashCard
              title="Riders online"
              live={Boolean(extras?.riders?.total)}
              meta={extras?.riders?.total ? `${extras.riders.total} on duty` : undefined}
              href={open("/admin/partners")}
              hrefLabel="Open riders and partners"
            >
              {extras?.riders?.list.length ? (
                <ul className="space-y-1.5">
                  {extras.riders.list.map((r) => (
                    <li key={r.id} className="flex min-h-12 items-center gap-3">
                      <PersonDisc name={r.name} online />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{r.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {r.city ? cityLabel(r.city) : "No city set"},{" "}
                          {r.jobs ? `${r.jobs} active ${r.jobs === 1 ? "job" : "jobs"}` : "free now"}
                        </span>
                      </span>
                      {r.phone ? (
                        <a
                          href={`tel:${r.phone}`}
                          aria-label={`Call ${r.name}`}
                          className="grid size-10 place-items-center rounded-xl bg-tile text-blue-700 transition-colors hover:bg-accent dark:text-highlight"
                        >
                          <Phone className="size-4" aria-hidden />
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <Quiet
                  icon={Bike}
                  title={extras && !extras.riders ? NOT_LOADED : extras ? "No riders online" : "No riders to show yet"}
                >
                  {extras && !extras.riders ? null : "Riders appear here when they go online in the rider app."}
                </Quiet>
              )}
            </DashCard>

            <div className="flex min-w-0 flex-col gap-5">
              <DashCard
                title="Bookings this week"
                tone="tile"
                meta={data ? `${(weekTotal / 7).toFixed(1)} a day on average` : undefined}
              >
                {data ? (
                  <PillBars
                    label="Bookings per day, last seven days"
                    data={data.weekly.map((d, i) => ({
                      label: d.label,
                      value: d.count,
                      current: i === data.weekly.length - 1,
                    }))}
                  />
                ) : (
                  <Quiet title="No figures to show yet" />
                )}
              </DashCard>

              <DashCard title="Due over the next seven days" className="flex-1">
                {week ? (
                  <ol className="grid grid-cols-7 gap-1.5">
                    {week.map((d) => (
                      <li key={d.iso} className="flex flex-col items-center gap-2 text-center">
                        <span className={cn("text-xs", d.today ? "font-bold" : "text-muted-foreground")}>
                          {d.weekday}
                        </span>
                        <span
                          className={cn(
                            "relative flex h-[4.5rem] w-full max-w-14 flex-col items-center justify-end overflow-hidden rounded-2xl bg-tile pb-2",
                            d.today && "ring-2 ring-blue-700 dark:ring-highlight",
                          )}
                        >
                          <span
                            aria-hidden
                            className="absolute inset-x-0 bottom-0 bg-[#c9d8fb] dark:bg-[#22397a]"
                            style={{ height: `${(d.count / weekPeak) * 100}%` }}
                          />
                          <span
                            className={cn(
                              "relative font-display text-lg leading-none font-bold tabular-nums",
                              !d.count && "text-muted-foreground",
                            )}
                          >
                            {d.count}
                          </span>
                          <span className="sr-only"> due on {d.day}</span>
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <Quiet icon={CalendarClock} title={extras ? NOT_LOADED : "No due dates to show yet"} />
                )}
              </DashCard>
            </div>
          </div>

          <DashCard
            title="Where every parcel is"
            tone="tile"
            href={open("/admin/exceptions")}
            hrefLabel="Open held-up parcels"
            meta={
              data ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5",
                    data.exceptionCount > 0 && "font-semibold text-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("size-2 rounded-full", data.exceptionCount ? "bg-mark-alert" : "bg-success")}
                  />
                  {data.exceptionCount ? `${data.exceptionCount} held up` : "None held up"}
                </span>
              ) : undefined
            }
          >
            <JourneyStrip
              label="Open parcels by stage"
              stages={[
                { label: "Booked", count: s?.booked ?? null, icon: PackagePlus },
                { label: "Collected", count: s?.collected ?? null, icon: PackageOpen },
                { label: "Origin hub", count: s?.at_origin_hub ?? null, icon: Warehouse },
                { label: "Export cleared", count: s?.export_cleared ?? null, icon: ShieldCheck },
                { label: "In transit", count: s?.in_transit ?? null, icon: Plane },
                { label: "Destination hub", count: s?.at_destination_hub ?? null, icon: Warehouse },
                { label: "Out for delivery", count: s?.out_for_delivery ?? null, icon: Truck },
              ]}
            />
          </DashCard>
        </div>

        <aside
          aria-label="Your queue"
          className="grid gap-5 lg:grid-cols-2 xl:grid-cols-1 xl:grid-rows-[auto_1fr] xl:pl-6"
        >
          <DashCard title="On schedule" href={open("/admin/shipments")} hrefLabel="Open all shipments">
            <Gauge
              good={active - late}
              bad={late}
              goodLabel="on schedule"
              badLabel="past due"
              emptyLabel={data ? "Nothing in the network yet" : "No figures to show yet"}
            />
            {work.length ? (
              <div className="mt-4 border-t pt-3">
                <WorkList rows={work} />
              </div>
            ) : null}
          </DashCard>

          <div className="relative pt-2.5">
            <span aria-hidden className="absolute inset-x-5 top-0 h-16 rounded-[24px] bg-mark-quiet/50" />
            <DashCard
              title="Due today"
              tone="ink"
              href={open("/admin/shipments")}
              hrefLabel="Open all shipments"
              className="relative h-full min-h-64"
            >
              {extras?.arrivals?.dueToday.length ? (
                <div className="flex h-full flex-col">
                  <ul className="space-y-1">
                    {extras.arrivals.dueToday.map((d) => (
                      <li key={d.id}>
                        <Link
                          href={open("/admin/shipments") ? `/admin/shipments/${d.id}` : `/track/${d.trackingId}`}
                          className="-mx-2 flex min-h-12 items-center gap-3 rounded-2xl px-2 transition-colors hover:bg-white/10"
                        >
                          <span
                            aria-hidden
                            className={cn(
                              "grid size-8 shrink-0 place-items-center rounded-full",
                              d.delivered ? "bg-white/15" : "bg-white text-blue-800",
                            )}
                          >
                            {d.delivered ? <PackageCheck className="size-4" /> : <Truck className="size-4" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-mono text-xs font-bold">{d.trackingId}</span>
                            <span className="block truncate text-xs text-white/80">to {cityLabel(d.destination)}</span>
                          </span>
                          <span
                            className={cn(
                              "grid size-6 place-items-center rounded-[7px] border",
                              d.delivered ? "border-gold-400 bg-gold-400 text-navy-950" : "border-white/60",
                            )}
                          >
                            {d.delivered ? <Check className="size-3.5" aria-hidden /> : null}
                            <span className="sr-only">{d.delivered ? "Delivered" : "Not delivered yet"}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-6">
                    <p className="font-display text-xl font-bold">
                      {extras.arrivals.dueTodayDone} of {extras.arrivals.dueTodayTotal} delivered
                    </p>
                    <div aria-hidden className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/20">
                      <div
                        className="h-full rounded-full bg-gold-400"
                        style={{ width: `${(extras.arrivals.dueTodayDone / extras.arrivals.dueTodayTotal) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-40 flex-col justify-end">
                  <p className="font-display text-xl font-bold">
                    {extras && !extras.arrivals
                      ? "Couldn't load today's parcels"
                      : extras
                        ? "Nothing due today"
                        : "No parcels to show yet"}
                  </p>
                  <p className="mt-1 text-sm text-white/80">
                    {extras && !extras.arrivals
                      ? "Refresh the page to try again."
                      : "Parcels with today's delivery date are listed here and ticked off as they arrive."}
                  </p>
                </div>
              )}
            </DashCard>
          </div>
        </aside>
      </div>

      <DashSection title="The last four weeks">
        <div className="grid gap-5 lg:grid-cols-3">
          {(
            [
              ["Bookings", extras?.trends.bookings, "bookings", "up"],
              ["Deliveries", extras?.trends.deliveries, "deliveries", "up"],
              ["Hold-ups", extras?.trends.holdUps, "hold-ups", "down"],
            ] as const
          ).map(([title, trend, unit, goodWhen]) => (
            <DashCard key={title} title={title}>
              {trend ? (
                <TrendLine trend={trend} unit={unit} goodWhen={goodWhen} />
              ) : (
                <Quiet title={extras ? NOT_LOADED : "No figures to show yet"} />
              )}
            </DashCard>
          ))}
        </div>
      </DashSection>

      <DashSection title="Latest bookings">
        <DashCard title="Recent shipments" tone="tile" href={open("/admin/shipments")} hrefLabel="Open all shipments">
          {data?.recent.length ? (
            <ShipmentTable rows={data.recent} base="/admin/shipments" />
          ) : (
            <Quiet icon={PackageOpen} title="No shipments yet">
              New bookings show here as soon as they are made.
            </Quiet>
          )}
        </DashCard>
      </DashSection>
    </div>
  );
}
