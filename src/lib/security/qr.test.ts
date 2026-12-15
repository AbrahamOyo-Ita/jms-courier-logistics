import { describe, expect, it } from "vitest";

import { groupSecret, qrDataUri } from "./qr";

describe("qrDataUri", () => {
  it("re-encodes raw SVG data URIs", () => {
    const out = qrDataUri('data:image/svg+xml;utf-8,<svg fill="#000"></svg>');
    expect(out).toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg fill="#000"></svg>')}`);
  });
  it("does not double-encode", () => {
    const enc = encodeURIComponent("<svg></svg>");
    expect(qrDataUri(`data:image/svg+xml;charset=utf-8,${enc}`)).toBe(`data:image/svg+xml;charset=utf-8,${enc}`);
  });
  it("keeps base64 and accepts bare SVG", () => {
    expect(qrDataUri("data:image/svg+xml;base64,PHN2Zz4=")).toBe("data:image/svg+xml;base64,PHN2Zz4=");
    expect(qrDataUri("<svg></svg>")).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
  });
  it("refuses anything else", () => {
    expect(qrDataUri("javascript:alert(1)")).toBeNull();
    expect(qrDataUri("data:text/html,<script>")).toBeNull();
    expect(qrDataUri("")).toBeNull();
  });
});

it("groups secrets in fours", () => {
  expect(groupSecret("JBSWY3DPEHPK3PXP")).toBe("JBSW Y3DP EHPK 3PXP");
  expect(groupSecret("ABCDE")).toBe("ABCD E");
});
