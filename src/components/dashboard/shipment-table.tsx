import Link from "next/link";
import { MoveRight } from "lucide-react";

import { StatusPill } from "@/components/ui/status-pill";
import { isShipmentStatus } from "@/lib/tracking/statuses";
import { cityLabel } from "./city";

export type ShipmentRow = {
  id: string;
  tracking_id: string;
  status: string;
  origin_city_id: string;
  destination_city_id: string;
  created_at: string;
  eta?: string | null;
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Recent shipments: a table from `lg` up, stacked rows on phones. `base` + id opens a shipment. */
export function ShipmentTable({ rows, base }: { rows: ShipmentRow[]; base: string }) {
  return (
    <>
      <table className="hidden w-full text-left text-sm lg:table">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th scope="col" className="pb-3 font-medium">
              Tracking ID
            </th>
            <th scope="col" className="pb-3 font-medium">
              Route
            </th>
            <th scope="col" className="pb-3 font-medium">
              Booked
            </th>
            <th scope="col" className="pb-3 font-medium">
              Due
            </th>
            <th scope="col" className="pb-3 text-right font-medium">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className="group relative border-t">
              <td className="py-3.5 pr-4">
                <Link
                  href={`${base}/${s.id}`}
                  className="font-mono text-[13px] font-bold whitespace-nowrap group-hover:text-blue-700 after:absolute after:inset-0 dark:group-hover:text-highlight"
                >
                  {s.tracking_id}
                </Link>
              </td>
              <td className="py-3.5 pr-4">
                <span className="inline-flex items-center gap-2">
                  {cityLabel(s.origin_city_id)}
                  <MoveRight className="size-4 text-muted-foreground" aria-hidden />
                  <span className="sr-only">to</span>
                  {cityLabel(s.destination_city_id)}
                </span>
              </td>
              <td className="py-3.5 pr-4 whitespace-nowrap text-muted-foreground tabular-nums">{day(s.created_at)}</td>
              <td className="py-3.5 pr-4 whitespace-nowrap text-muted-foreground tabular-nums">
                {s.eta ? day(s.eta) : "Not set"}
              </td>
              <td className="py-3.5">
                <span className="flex justify-end">
                  {isShipmentStatus(s.status) ? <StatusPill status={s.status} size="sm" /> : s.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y lg:hidden">
        {rows.map((s) => (
          <li key={s.id}>
            <Link href={`${base}/${s.id}`} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="block font-mono text-[13px] font-bold">{s.tracking_id}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {cityLabel(s.origin_city_id)} to {cityLabel(s.destination_city_id)}
                </span>
              </span>
              {isShipmentStatus(s.status) ? <StatusPill status={s.status} size="sm" /> : s.status}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
