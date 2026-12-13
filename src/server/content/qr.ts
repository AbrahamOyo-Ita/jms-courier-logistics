import "server-only";

import bwipjs from "bwip-js/node";

/** QR code as an SVG string (bwip-js, A4). Rendered at build time for static pages. */
export function qrSvg(text: string): string {
  return bwipjs.toSVG({ bcid: "qrcode", text, scale: 4, paddingwidth: 0, paddingheight: 0 });
}
