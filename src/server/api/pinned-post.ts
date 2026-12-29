import "server-only";

import { lookup } from "node:dns/promises";
import { request } from "node:https";
import type { LookupFunction } from "node:net";

import { isPrivateAddress, webhookUrlProblem } from "@/lib/developers/webhook-url";

export class BlockedAddressError extends Error {}

type Address = { address: string; family: number };

/** A resolver that only ever answers with addresses we have already checked. */
export function pinnedLookup(addresses: Address[]): LookupFunction {
  return (_host, options, callback) => {
    if (options.all) (callback as (e: null, a: Address[]) => void)(null, addresses);
    else callback(null, addresses[0]!.address, addresses[0]!.family);
  };
}

/**
 * POSTs to a customer-supplied https URL. The name is resolved once, every address must be
 * public, and the connection is pinned to those addresses: a DNS answer that changes
 * between the check and the request (DNS rebinding) cannot reach our own network.
 * Redirects are not followed. Resolves to the HTTP status.
 */
export async function pinnedPost(
  raw: string,
  headers: Record<string, string>,
  body: string,
  timeoutMs = 10_000,
): Promise<number> {
  if (webhookUrlProblem(raw)) throw new BlockedAddressError();
  const url = new URL(raw);
  const signal = AbortSignal.timeout(timeoutMs);
  const addresses = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true }).catch(() => []);
  if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) throw new BlockedAddressError();
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: "POST",
        headers: { ...headers, "Content-Length": String(Buffer.byteLength(body)) },
        lookup: pinnedLookup(addresses),
        signal,
        agent: false,
      },
      (res) => {
        resolve(res.statusCode ?? 0);
        // Only the status matters; never read an endless response.
        res.destroy();
      },
    );
    req.on("error", (err) => reject(signal.aborted ? (signal.reason as Error) : err));
    req.end(body);
  });
}
