const fmt = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Africa/Lagos",
});

/** "13 Dec 2026" for an ISO date, identical on server and client. */
export function formatPostDate(iso: string): string {
  return fmt.format(new Date(`${iso}T12:00:00Z`));
}
