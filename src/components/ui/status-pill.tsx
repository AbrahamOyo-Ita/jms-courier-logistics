import * as React from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CircleDot,
  MapPinOff,
  PackageCheck,
  PackageX,
  PauseCircle,
  Plane,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Undo2,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { STATUS_META, type ShipmentStatus } from "@/lib/tracking/statuses";

/** One colour + icon per status. Text colours are dark enough for AA on their tint. */
const STATUS_STYLE: Record<ShipmentStatus, { className: string; icon: LucideIcon }> = {
  booked: { className: "bg-slate-100 text-slate-900 dark:bg-white/10 dark:text-white", icon: CircleDot },
  collected: { className: "bg-[#e6f0ff] text-[#173f8f] dark:bg-[#173f8f]/40 dark:text-[#bcd4ff]", icon: PackageCheck },
  at_origin_hub: { className: "bg-[#e8ecfb] text-[#25307a] dark:bg-[#25307a]/50 dark:text-[#c7cffc]", icon: Warehouse },
  export_cleared: {
    className: "bg-[#e3f4f6] text-[#0c5560] dark:bg-[#0c5560]/50 dark:text-[#a9e6ee]",
    icon: ShieldCheck,
  },
  in_transit: { className: "bg-[#ece7fd] text-[#47279a] dark:bg-[#47279a]/50 dark:text-[#d6cbff]", icon: Plane },
  at_destination_hub: {
    className: "bg-[#e6eaf5] text-[#1c2f66] dark:bg-[#1c2f66]/60 dark:text-[#c6d2f5]",
    icon: Warehouse,
  },
  out_for_delivery: { className: "bg-gold-100 text-[#6b3f00] dark:bg-gold-500/20 dark:text-gold-400", icon: Truck },
  delivered: { className: "bg-[#e3f6ea] text-[#0f6b32] dark:bg-[#0f6b32]/40 dark:text-[#9be3b6]", icon: CheckCircle2 },
  on_hold: { className: "bg-[#fff1dc] text-[#7a4300] dark:bg-warning/20 dark:text-[#f5b453]", icon: PauseCircle },
  customs_hold: { className: "bg-[#fff1dc] text-[#7a4300] dark:bg-warning/20 dark:text-[#f5b453]", icon: ShieldAlert },
  delivery_attempted: {
    className: "bg-[#fff1dc] text-[#7a4300] dark:bg-warning/20 dark:text-[#f5b453]",
    icon: AlertTriangle,
  },
  address_issue: { className: "bg-[#fff1dc] text-[#7a4300] dark:bg-warning/20 dark:text-[#f5b453]", icon: MapPinOff },
  damaged: { className: "bg-[#fde8e8] text-[#9b1c1c] dark:bg-danger/20 dark:text-[#f8a3a3]", icon: PackageX },
  returned_to_sender: { className: "bg-[#fde8e8] text-[#9b1c1c] dark:bg-danger/20 dark:text-[#f8a3a3]", icon: Undo2 },
  cancelled: {
    className: "bg-[#f1f2f5] text-[#4a5670] line-through decoration-1 dark:bg-white/5 dark:text-[#a9b4cc]",
    icon: Ban,
  },
};

function StatusPill({
  status,
  size = "md",
  className,
}: {
  status: ShipmentStatus;
  size?: "sm" | "md";
  className?: string;
}) {
  const meta = STATUS_META[status];
  const { className: tone, icon: Icon } = STATUS_STYLE[status];
  return (
    <span
      data-slot="status-pill"
      data-status={status}
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full font-medium whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
        tone,
        className,
      )}
    >
      <Icon aria-hidden className={size === "sm" ? "size-3" : "size-3.5"} />
      {meta.label}
    </span>
  );
}

export { StatusPill, STATUS_STYLE };
