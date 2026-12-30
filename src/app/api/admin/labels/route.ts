import { LABEL_ROLES } from "@/lib/auth/roles";
import { siteUrl } from "@/lib/config/brand";
import { labelRequestSchema, MAX_PIECE_LABELS, ticketFromHand } from "@/lib/labels/ticket";
import { requireStaffActor } from "@/lib/security/server/staff-guard";
import { findBookingLabel } from "@/server/admin/labels";
import { getPortalSession } from "@/server/auth/session";
import { pdfResponse, perPiece, renderLabels, type LabelData } from "@/server/documents/labels";
import { recordAudit } from "@/server/security/audit";

export const runtime = "nodejs";

const refuse = (status: number, message: string) =>
  new Response(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

/**
 * The PDF behind "Print ticket" at /admin/labels. The page posts a plain form into a new tab,
 * so the browser's own PDF viewer prints it on every phone and computer.
 */
export async function POST(request: Request) {
  const session = await getPortalSession();
  // Local preview without a staff account: a typed ticket touches no data, so it may print.
  const preview =
    session.kind === "dev-preview" && session.ctx.roles.some((r) => (LABEL_ROLES as readonly string[]).includes(r));
  const access = preview ? null : await requireStaffActor(LABEL_ROLES);
  if (access && !access.ok) return refuse(403, "Your account cannot print shipping tickets.");

  let body: unknown;
  try {
    body = JSON.parse(String((await request.formData()).get("request")));
  } catch {
    return refuse(400, "The ticket details did not arrive. Go back and try again.");
  }
  const parsed = labelRequestSchema.safeParse(body);
  if (!parsed.success) return refuse(400, parsed.error.issues[0]?.message ?? "Check the ticket details.");
  const input = parsed.data;

  let label: LabelData;
  let shipmentId: string | null = null;
  if (input.source === "hand") label = ticketFromHand(input.ticket);
  else {
    const found = access ? await findBookingLabel(input.trackingId) : null;
    if (!found) return refuse(404, "That booking was not found in your locations.");
    shipmentId = found.shipmentId;
    label = { ...found.label, marks: input.marks };
  }

  const labels = input.perPiece && label.pieces <= MAX_PIECE_LABELS ? perPiece(label) : [label];
  const pdf = await renderLabels(labels, siteUrl());
  if (access?.ok)
    await recordAudit({
      actorId: access.actor.id,
      actorRoles: access.actor.roles,
      action: "shipping_ticket_printed",
      entityType: "shipment",
      entityId: shipmentId,
      // Names, phones and addresses stay out of the audit log.
      after: {
        source: input.source,
        trackingId: label.trackingId,
        from: label.from.city,
        to: label.to.city,
        pieces: label.pieces,
        labels: labels.length,
      },
    });
  return pdfResponse(pdf, `${label.trackingId ?? "JMS-ticket"}.pdf`);
}
