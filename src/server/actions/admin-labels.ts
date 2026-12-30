"use server";

import { LABEL_ROLES } from "@/lib/auth/roles";
import { siteUrl } from "@/lib/config/brand";
import type { Ticket } from "@/lib/labels/ticket";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { normaliseTrackingId } from "@/lib/tracking/tracking-id";
import { findBookingLabel } from "@/server/admin/labels";
import { qrSvg } from "@/server/content/qr";

type Result = { ok: true; ticket: Ticket; qr: string } | { ok: false; message: string };

/** Fills the ticket at /admin/labels from a booking. */
export async function findTicket(input: string): Promise<Result> {
  const access = await requireStaffActor(LABEL_ROLES);
  if (!access.ok) return { ok: false, message: "Sign in with a staff account that handles shipments to open a booking." };
  const trackingId = typeof input === "string" ? normaliseTrackingId(input) : null;
  if (!trackingId) return { ok: false, message: "Enter the full tracking ID, like JMS-NG-NG-000431." };
  const found = await findBookingLabel(trackingId);
  if (!found) return { ok: false, message: `No booking ${trackingId} in your locations. Check the number and try again.` };
  return { ok: true, ticket: found.label, qr: qrSvg(`${siteUrl()}/track/${trackingId}`) };
}
