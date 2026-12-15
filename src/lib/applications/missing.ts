/**
 * The submit functions in the database raise "Application incomplete: phone, bank"
 * (or "Verification incomplete: …"). These helpers turn that into links back to the
 * steps that need attention.
 */

export type MissingTarget = { step: string; label: string };
export type MissingItem = { code: string; step: string | null; label: string };

const INCOMPLETE_RE = /(?:Application|Verification) incomplete:\s*(.+)$/i;

/** Codes from the database message, or null if the message is something else. */
export function parseMissingCodes(message: string | null | undefined): string[] | null {
  const m = message ? INCOMPLETE_RE.exec(message.trim()) : null;
  if (!m) return null;
  return [
    ...new Set(
      m[1]!
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^[a-z_]+$/.test(s)),
    ),
  ];
}

export function mapMissing(codes: string[], table: Record<string, MissingTarget>): MissingItem[] {
  return codes.map((code) => {
    const t = table[code];
    return t ? { code, step: t.step, label: t.label } : { code, step: null, label: code.replace(/_/g, " ") };
  });
}
