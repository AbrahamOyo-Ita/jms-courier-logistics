import "server-only";

import { headers } from "next/headers";

export type RequestMeta = { ip: string | null; userAgent: string | null };

/** Client IP and user agent for rate limits and audit rows (Vercel sets x-forwarded-for). */
export async function requestMeta(): Promise<RequestMeta> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || h.get("x-real-ip") || null;
  return {
    ip: ip && /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null,
    userAgent: h.get("user-agent")?.slice(0, 512) ?? null,
  };
}
