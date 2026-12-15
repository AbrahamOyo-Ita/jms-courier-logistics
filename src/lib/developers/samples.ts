import { API_BASE_URL, API_KEY_PREFIX, EXAMPLE_QUOTE_REQUEST, EXAMPLE_TRACKING_ID } from "./openapi";

/**
 * Code samples for /business/developers. They call the documented endpoints with the
 * same example request the OpenAPI spec uses, so docs and spec agree.
 */

export type CodeSample = {
  id: "curl" | "javascript" | "php" | "python";
  label: string;
  language: string;
  code: string;
};

const body = JSON.stringify(EXAMPLE_QUOTE_REQUEST, null, 2);
const indent = (s: string, n: number) => s.replace(/\n/g, `\n${" ".repeat(n)}`);
const key = `${API_KEY_PREFIX.test}xxxxxxxxxxxxxxxx`;

export const QUOTE_AND_TRACK_SAMPLES: CodeSample[] = [
  {
    id: "curl",
    label: "cURL",
    language: "bash",
    code: `# 1. Get a quote
curl ${API_BASE_URL}/quotes \\
  -H "Authorization: Bearer $JMS_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${indent(body, 2)}'

# 2. Track a shipment
curl ${API_BASE_URL}/tracking/${EXAMPLE_TRACKING_ID} \\
  -H "Authorization: Bearer $JMS_API_KEY"`,
  },
  {
    id: "javascript",
    label: "JavaScript",
    language: "javascript",
    code: `// Node 18+ or any runtime with fetch. Keep the key on your server.
const BASE = "${API_BASE_URL}";
const headers = {
  Authorization: \`Bearer \${process.env.JMS_API_KEY}\`, // ${key}
  "Content-Type": "application/json",
};

// 1. Get a quote
const quote = await fetch(\`\${BASE}/quotes\`, {
  method: "POST",
  headers,
  body: JSON.stringify(${indent(body, 2)}),
}).then((r) => r.json());

// Amounts are integers in minor units (pesewas, kobo).
for (const o of quote.options) {
  console.log(o.tier, o.total.amount / 100, o.total.currency);
}

// 2. Track a shipment
const tracking = await fetch(\`\${BASE}/tracking/${EXAMPLE_TRACKING_ID}\`, { headers })
  .then((r) => r.json());
console.log(tracking.status, tracking.events.at(-1));`,
  },
  {
    id: "php",
    label: "PHP",
    language: "php",
    code: `<?php
$base = "${API_BASE_URL}";
$key  = getenv("JMS_API_KEY"); // ${key}

function jms(string $method, string $url, string $key, ?array $body = null): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => [
            "Authorization: Bearer $key",
            "Content-Type: application/json",
        ],
        CURLOPT_POSTFIELDS     => $body ? json_encode($body) : null,
    ]);
    $res = json_decode(curl_exec($ch), true);
    curl_close($ch);
    return $res;
}

// 1. Get a quote
$quote = jms("POST", "$base/quotes", $key, [
${Object.entries(EXAMPLE_QUOTE_REQUEST)
  .map(([k, v]) => `    "${k}" => ${typeof v === "string" ? `"${v}"` : v},`)
  .join("\n")}
]);

// 2. Track a shipment
$tracking = jms("GET", "$base/tracking/${EXAMPLE_TRACKING_ID}", $key);
echo $tracking["status"];`,
  },
  {
    id: "python",
    label: "Python",
    language: "python",
    code: `import os
import requests

BASE = "${API_BASE_URL}"
HEADERS = {"Authorization": f"Bearer {os.environ['JMS_API_KEY']}"}  # ${key}

# 1. Get a quote
quote = requests.post(f"{BASE}/quotes", headers=HEADERS, json={
${Object.entries(EXAMPLE_QUOTE_REQUEST)
  .map(([k, v]) => `    "${k}": ${typeof v === "string" ? `"${v}"` : v},`)
  .join("\n")}
}, timeout=30).json()

# Amounts are integers in minor units (pesewas, kobo).
for option in quote["options"]:
    print(option["tier"], option["total"]["amount"] / 100, option["total"]["currency"])

# 2. Track a shipment
tracking = requests.get(f"{BASE}/tracking/${EXAMPLE_TRACKING_ID}", headers=HEADERS, timeout=30).json()
print(tracking["status"])`,
  },
];

/** Verifying a webhook signature (Node). */
export const WEBHOOK_VERIFY_SAMPLE = `import crypto from "node:crypto";

// X-JMS-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">
export function verifyJmsWebhook(rawBody, header, secret) {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=")));
  const expected = crypto
    .createHmac("sha256", secret)
    .update(\`\${parts.t}.\${rawBody}\`)
    .digest("hex");
  const given = Buffer.from(parts.v1 ?? "");
  const want = Buffer.from(expected);
  const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300;
  return fresh && given.length === want.length && crypto.timingSafeEqual(want, given);
}`;
