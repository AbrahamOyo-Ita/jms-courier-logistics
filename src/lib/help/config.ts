/**
 * Help-centre settings that JMS has not supplied yet. Each is null until configured and
 * renders as a visible placeholder (tracked in docs/placeholders.md).
 */

/** Public service status page (for example a hosted status page). [PLACEHOLDER] */
export function statusPageUrl(env: Record<string, string | undefined> = process.env): string | null {
  const url = env.NEXT_PUBLIC_STATUS_PAGE_URL?.trim();
  return url && /^https:\/\//.test(url) ? url : null;
}
