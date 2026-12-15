import type { AuthActionResult } from "@/lib/auth/schemas";
import type { MissingItem } from "./missing";

/**
 * Result of an application server action: the shared auth result shapes, plus data on
 * success and an "incomplete" shape that links back to the steps still missing.
 */
export type ApplicationResult<T = undefined> =
  | Exclude<AuthActionResult, { status: "ok" }>
  | { status: "ok"; data: T; message?: string; redirectTo?: string }
  | { status: "incomplete"; message: string; missing: MissingItem[] }
  /** Saved only on this device because accounts or the database aren't live. */
  | { status: "local"; message: string };
