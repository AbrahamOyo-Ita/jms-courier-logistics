import "server-only";

import { createHash } from "node:crypto";
import { type API_ERRORS, RATE_LIMIT_PER_MINUTE } from "@/lib/developers/openapi";
import { adminDb } from "@/server/db";
import { hashKey } from "./keys";

/**
 * Shared plumbing for /api/v1 (Phase 7): API key auth, per-key rate limits, idempotency
 * keys, one error format ({ error: { code, message, requestId, fieldErrors? } }) and a
 * request log row for every call. Route handlers only contain the endpoint logic.
 */
export type ApiErrorCode = (typeof API_ERRORS)[number]["code"];
export type ApiKeyContext = {
  keyId: string;
  orgId: string;
  mode: "test" | "live";
  requestId: string;
  idempotencyKey: string | null;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ApiErrorCode,
    message: string,
    public fieldErrors?: Record<string, string[]>,
    public headers?: Record<string, string>,
  ) {
    super(message);
  }
}

const requestIdOf = () => `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;

function errorResponse(e: ApiError, requestId: string, extra: Record<string, string> = {}) {
  return Response.json(
    { error: { code: e.code, message: e.message, requestId, ...(e.fieldErrors ? { fieldErrors: e.fieldErrors } : {}) } },
    { status: e.status, headers: { "X-Request-Id": requestId, ...extra, ...(e.headers ?? {}) } },
  );
}

async function authenticate(request: Request): Promise<{ keyId: string; orgId: string; mode: "test" | "live" }> {
  const header = request.headers.get("authorization") ?? "";
  const m = /^Bearer\s+(jms_(test|live)_[A-Za-z0-9]{32})$/.exec(header.trim());
  if (!m) throw new ApiError(401, "unauthorized", "Send your API key as Authorization: Bearer <key>.");
  const db = adminDb();
  const { data: key } = await db
    .from("api_keys")
    .select("id,organization_id,mode,revoked_at")
    .eq("key_hash", hashKey(m[1]!))
    .maybeSingle();
  if (!key || key.revoked_at) throw new ApiError(401, "unauthorized", "This API key is not valid or was revoked.");
  const { data: org } = await db.from("organizations").select("kind,status").eq("id", key.organization_id).single();
  if (!org || org.kind !== "merchant") throw new ApiError(401, "unauthorized", "This API key is not valid.");
  if (key.mode === "live" && org.status !== "approved")
    throw new ApiError(403, "forbidden", "Live keys work once JMS approves your business account.");
  // Last-used is informational; do not block the request on it.
  void db.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", key.id);
  return { keyId: key.id, orgId: key.organization_id, mode: key.mode };
}

async function rateLimit(keyId: string) {
  const { data, error } = await adminDb().rpc("api_rate_hit", { p_key_id: keyId, p_window_seconds: 60 });
  const reset = 60 - (Math.floor(Date.now() / 1000) % 60);
  if (error) return { remaining: RATE_LIMIT_PER_MINUTE, reset };
  const hits = Number(data);
  if (hits > RATE_LIMIT_PER_MINUTE)
    throw new ApiError(429, "rate_limited", `Limit is ${RATE_LIMIT_PER_MINUTE} requests a minute.`, undefined, {
      "Retry-After": String(reset),
      "X-RateLimit-Limit": String(RATE_LIMIT_PER_MINUTE),
      "X-RateLimit-Remaining": "0",
      "X-RateLimit-Reset": String(reset),
    });
  return { remaining: Math.max(0, RATE_LIMIT_PER_MINUTE - hits), reset };
}

function clientIp(request: Request) {
  return (request.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim().slice(0, 64) || null;
}

/** Wraps an endpoint: auth → rate limit → (idempotency) → handler → log. */
export function apiHandler<P extends Record<string, string>>(
  handler: (ctx: ApiKeyContext, request: Request, params: P, body: unknown) => Promise<Response>,
  opts: { idempotent?: boolean } = {},
) {
  return async (request: Request, context: { params: Promise<P> }): Promise<Response> => {
    const started = Date.now();
    const requestId = requestIdOf();
    const url = new URL(request.url);
    let auth: { keyId: string; orgId: string; mode: "test" | "live" } | null = null;
    let response: Response;
    let errorCode: string | null = null;
    try {
      auth = await authenticate(request);
      const { remaining, reset } = await rateLimit(auth.keyId);
      const params = await context.params;
      let body: unknown = undefined;
      let raw = "";
      if (request.method === "POST") {
        raw = await request.text();
        if (raw.length > 1_000_000) throw new ApiError(400, "invalid_request", "The request body is too large.");
        if (raw.trim()) {
          try {
            body = JSON.parse(raw);
          } catch {
            throw new ApiError(400, "invalid_request", "The body must be valid JSON.");
          }
        }
      }
      const idem = request.headers.get("idempotency-key");
      if (idem !== null && (idem.length < 1 || idem.length > 255))
        throw new ApiError(400, "invalid_request", "Idempotency-Key must be 1 to 255 characters.");
      const ctx: ApiKeyContext = { ...auth, requestId, idempotencyKey: idem };
      const run = () => handler(ctx, request, params, body);
      response = opts.idempotent && idem ? await withIdempotency(ctx, request.method, url.pathname, raw, run) : await run();
      response.headers.set("X-RateLimit-Limit", String(RATE_LIMIT_PER_MINUTE));
      response.headers.set("X-RateLimit-Remaining", String(remaining));
      response.headers.set("X-RateLimit-Reset", String(reset));
      response.headers.set("X-Request-Id", requestId);
    } catch (e) {
      const err =
        e instanceof ApiError
          ? e
          : (console.error(JSON.stringify({ level: "error", msg: "api_unhandled", requestId, error: (e as Error).message })),
            new ApiError(500, "server_error", "Something failed on our side. Retry with the same Idempotency-Key."));
      errorCode = err.code;
      response = errorResponse(err, requestId);
    }
    if (auth) {
      const { error } = await adminDb()
        .from("api_request_logs")
        .insert({
          organization_id: auth.orgId,
          key_id: auth.keyId,
          mode: auth.mode,
          method: request.method,
          path: url.pathname.slice(0, 300),
          status: response.status,
          duration_ms: Date.now() - started,
          request_id: requestId,
          error_code: errorCode,
          ip: clientIp(request),
        });
      if (error) console.error(JSON.stringify({ level: "warn", msg: "api_log_failed", requestId }));
    }
    return response;
  };
}

/**
 * Same key + same body → the first response is replayed. Same key + different body →
 * 409. Server errors release the key so the client can retry.
 */
async function withIdempotency(
  ctx: ApiKeyContext,
  method: string,
  path: string,
  raw: string,
  run: () => Promise<Response>,
): Promise<Response> {
  const db = adminDb();
  const hash = createHash("sha256").update(`${method} ${path}\n${raw}`).digest("hex");
  const { error: claimError } = await db
    .from("api_idempotency")
    .insert({ key_id: ctx.keyId, idem_key: ctx.idempotencyKey!, method, path, request_hash: hash });
  if (claimError) {
    const { data: prior } = await db
      .from("api_idempotency")
      .select("request_hash,status,response")
      .eq("key_id", ctx.keyId)
      .eq("idem_key", ctx.idempotencyKey!)
      .maybeSingle();
    if (!prior) throw new ApiError(500, "server_error", "Could not record the Idempotency-Key. Retry.");
    if (prior.request_hash !== hash)
      throw new ApiError(409, "idempotency_conflict", "This Idempotency-Key was already used with a different request.");
    if (prior.status === null)
      throw new ApiError(409, "idempotency_conflict", "A request with this Idempotency-Key is still in progress.");
    const replay = Response.json(prior.response, { status: prior.status });
    replay.headers.set("Idempotent-Replayed", "true");
    return replay;
  }
  let response: Response;
  try {
    response = await run();
  } catch (e) {
    if (!(e instanceof ApiError) || e.status >= 500)
      await db.from("api_idempotency").delete().eq("key_id", ctx.keyId).eq("idem_key", ctx.idempotencyKey!);
    else
      await db
        .from("api_idempotency")
        .update({
          status: e.status,
          response: { error: { code: e.code, message: e.message, requestId: ctx.requestId, ...(e.fieldErrors ? { fieldErrors: e.fieldErrors } : {}) } },
        })
        .eq("key_id", ctx.keyId)
        .eq("idem_key", ctx.idempotencyKey!);
    throw e;
  }
  const json = response.headers.get("content-type")?.includes("application/json")
    ? await response.clone().json().catch(() => null)
    : null;
  if (response.status >= 500 || json === null)
    await db.from("api_idempotency").delete().eq("key_id", ctx.keyId).eq("idem_key", ctx.idempotencyKey!);
  else
    await db
      .from("api_idempotency")
      .update({ status: response.status, response: json })
      .eq("key_id", ctx.keyId)
      .eq("idem_key", ctx.idempotencyKey!);
  return response;
}

/** Zod failure → 400 with field errors keyed by dotted path. */
export function invalid(issues: { path: PropertyKey[]; message: string }[]): ApiError {
  const fieldErrors: Record<string, string[]> = {};
  for (const i of issues) {
    const k = i.path.map(String).join(".") || "body";
    (fieldErrors[k] ??= []).push(i.message);
  }
  return new ApiError(400, "invalid_request", "Some fields are missing or invalid. See fieldErrors.", fieldErrors);
}
