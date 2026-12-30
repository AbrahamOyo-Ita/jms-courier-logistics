import "server-only";

import bwipjs from "bwip-js/node";

const EYE = 7;

/**
 * QR code as an SVG string (bwip-js, A4). Rendered at build time for static pages. Drawn with
 * soft corners, so it belongs on the site's rounded tiles: neighbouring squares join into one
 * rounded stroke, and the three corner eyes are rounded rings. Everything stays on the grid and
 * solid, so scanners read it like any other.
 */
export function qrSvg(text: string): string {
  const [code] = bwipjs.raw({ bcid: "qrcode", text }) as unknown as { pixs: number[]; pixx: number }[];
  const { pixs, pixx: n } = code!;
  const inEye = (x: number, y: number) => ((x < EYE || x >= n - EYE) && y < EYE ? true : x < EYE && y >= n - EYE);
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && !inEye(x, y) && pixs[y * n + x] === 1;

  let path = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!on(x, y)) continue;
      const [up, right, down, left] = [on(x, y - 1), on(x + 1, y), on(x, y + 1), on(x - 1, y)];
      // A corner is round only where nothing joins on to either side of it.
      const r = (a: boolean, b: boolean) => (a || b ? 0 : 0.42);
      const [tl, tr, br, bl] = [r(up, left), r(up, right), r(down, right), r(down, left)];
      path +=
        `M${x + tl} ${y}H${x + 1 - tr}${tr ? `a${tr} ${tr} 0 0 1 ${tr} ${tr}` : ""}V${y + 1 - br}` +
        `${br ? `a${br} ${br} 0 0 1 -${br} ${br}` : ""}H${x + bl}${bl ? `a${bl} ${bl} 0 0 1 -${bl} -${bl}` : ""}V${y + tl}` +
        `${tl ? `a${tl} ${tl} 0 0 1 ${tl} -${tl}` : ""}z`;
    }
  const eyes = [
    [0, 0],
    [n - EYE, 0],
    [0, n - EYE],
  ]
    .map(
      ([x, y]) =>
        `<rect x="${x! + 0.5}" y="${y! + 0.5}" width="6" height="6" rx="1.75" fill="none" stroke="currentColor"/>` +
        `<rect x="${x! + 2}" y="${y! + 2}" width="3" height="3" rx="0.95"/>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" fill="currentColor">${eyes}<path d="${path}"/></svg>`;
}
