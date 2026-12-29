/**
 * Webhook URLs must be public HTTPS endpoints. Blocks loopback, link-local, private and
 * internal hostnames so a merchant cannot point JMS at its own network (SSRF). DNS that
 * later resolves to a private address is refused again at delivery time by the same
 * check on the resolved address.
 */
export function isPrivateAddress(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
  // IPv6 literal: loopback, unspecified, unique-local, link-local or IPv4-mapped.
  // Also link-local fe80::/10, site-local, multicast, and addresses that embed an IPv4 one
  // (::x, IPv4-mapped, NAT64, 6to4), which could point back inside.
  if (h.includes(":")) return h.startsWith("::") || /^f[c-f]/.test(h) || h.startsWith("64:ff9b:") || h.startsWith("2002:");
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (!v4) return false;
  const [a, b] = [Number(v4[1]), Number(v4[2])];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0 && Number(v4[3]) === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

export function webhookUrlProblem(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "Enter a full URL starting with https://";
  }
  if (url.protocol !== "https:") return "Webhook URLs must use HTTPS.";
  if (url.username || url.password) return "Remove the username and password from the URL.";
  if (url.port && url.port !== "443") return "Use the standard HTTPS port.";
  if (isPrivateAddress(url.hostname)) return "Use a public address. Private and local networks are not allowed.";
  if (raw.length > 500) return "The URL is too long.";
  return null;
}
