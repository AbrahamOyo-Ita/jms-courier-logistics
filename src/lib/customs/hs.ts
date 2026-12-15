/** HS code suggestions for item declarations (search runs over the seeded hs_codes table). */
export type HsCode = { code: string; description: string; keywords: string };

const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9.\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);

/**
 * Ranks codes for a free-text item description or a partial code. A code prefix wins;
 * otherwise each query word scores more for a keyword hit than a description hit.
 */
export function searchHsCodes(list: readonly HsCode[], query: string, limit = 6): HsCode[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const digits = q.replace(/[^0-9]/g, "");
  if (/^[0-9.\s]+$/.test(q) && digits.length >= 2)
    return list.filter((h) => h.code.replace(".", "").startsWith(digits)).slice(0, limit);
  const terms = words(q);
  if (!terms.length) return [];
  const scored = list
    .map((h) => {
      const kw = ` ${h.keywords.toLowerCase()} `;
      const desc = h.description.toLowerCase();
      let score = 0;
      for (const t of terms) {
        const stem = t.length > 3 && t.endsWith("s") ? t.slice(0, -1) : t;
        if (kw.includes(` ${t} `) || kw.includes(` ${stem} `)) score += 3;
        else if (kw.includes(stem)) score += 2;
        else if (desc.includes(stem)) score += 1;
      }
      return { h, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.h.code.localeCompare(b.h.code));
  return scored.slice(0, limit).map((x) => x.h);
}

export const HS_DISCLAIMER =
  "Suggestions use six-digit HS 2022 headings. Customs in the destination country decides the final code.";
