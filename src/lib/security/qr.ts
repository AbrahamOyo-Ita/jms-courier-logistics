/**
 * Supabase returns the TOTP QR code as an SVG data URI, sometimes with the SVG markup
 * unescaped ("data:image/svg+xml;utf-8,<svg …>"). Characters such as "#" then break the
 * URI, so re-encode it. Anything that isn't an SVG data URI or raw SVG is refused.
 */
export function qrDataUri(qr: string | null | undefined): string | null {
  const s = (qr ?? "").trim();
  if (!s) return null;
  const m = /^data:image\/svg\+xml(?:;(?:utf-?8|charset=utf-?8))?(;base64)?,([\s\S]*)$/i.exec(s);
  if (m) {
    if (m[1]) return `data:image/svg+xml;base64,${m[2]}`;
    let svg = m[2]!;
    try {
      // Already percent-encoded? Decode once so we don't double-encode.
      if (!svg.trimStart().startsWith("<")) svg = decodeURIComponent(svg);
    } catch {
      return null;
    }
    return svg.trimStart().startsWith("<") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null;
  }
  if (s.startsWith("<svg")) return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
  return null;
}

/** "JBSWY3DPEHPK3PXP" → "JBSW Y3DP EHPK 3PXP" for easier manual entry. */
export function groupSecret(secret: string): string {
  return secret.replace(/\s+/g, "").replace(/(.{4})(?=.)/g, "$1 ");
}
