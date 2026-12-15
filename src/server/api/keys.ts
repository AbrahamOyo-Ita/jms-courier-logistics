import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { API_KEY_PREFIX } from "@/lib/developers/openapi";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** 32 base62 characters (~190 bits). Rejection sampling keeps the distribution even. */
export function randomToken(length = 32): string {
  let out = "";
  while (out.length < length) {
    for (const byte of randomBytes(length * 2)) {
      if (byte < 248 && out.length < length) out += ALPHABET[byte % 62];
    }
  }
  return out;
}

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** A new key. Only the hash is stored; the plain key is shown once. */
export function generateApiKey(mode: "test" | "live") {
  const key = `${API_KEY_PREFIX[mode]}${randomToken(32)}`;
  return { key, hash: hashKey(key), prefix: key.slice(0, API_KEY_PREFIX[mode].length + 4) };
}

export function generateWebhookSecret(): string {
  return `whsec_${randomToken(40)}`;
}

/** Public ID formats from the OpenAPI spec (whe_…), mapped to and from UUIDs. */
export const endpointPublicId = (uuid: string) => `whe_${uuid.replace(/-/g, "")}`;
export function endpointUuid(publicId: string): string | null {
  const m = /^whe_([0-9a-f]{32})$/.exec(publicId);
  if (!m) return null;
  const h = m[1]!;
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const quotePublicId = (uuid: string) => `quo_${uuid.replace(/-/g, "")}`;
export function quoteUuid(publicId: string): string | null {
  const m = /^quo_([0-9a-f]{32})$/.exec(publicId);
  if (!m) return null;
  const h = m[1]!;
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
