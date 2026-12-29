"use client";

import * as React from "react";

import {
  draftKey,
  draftReducer,
  parseDraft,
  serializeDraft,
  type DraftAction,
  type DraftState,
} from "@/lib/applications/draft";
import type { ApplicationResult } from "@/lib/applications/result";

type Options<S extends string, V extends object> = {
  kind: "rider" | "courier";
  /** Signed-in user id, or "preview" when no account is live. */
  userKey: string;
  isStep: (v: unknown) => v is S;
  initial: { step: S; completed: S[]; values: V };
  /** The database is reachable for this user (otherwise the draft lives on this device only). */
  live: boolean;
};

export type PersistOutcome<T> =
  { ok: true; data?: T } | { ok: false; result: Exclude<ApplicationResult<T>, { status: "ok" }> };

/**
 * Wizard state with a device copy in localStorage. With a live account the database
 * is the source of truth and the device copy is only a mirror; without one (preview,
 * or before accounts open) the device copy is all there is, and the UI says so.
 */
export function useApplicationDraft<S extends string, V extends object>({
  kind,
  userKey,
  isStep,
  initial,
  live,
}: Options<S, V>) {
  const [state, dispatch] = React.useReducer(
    draftReducer as (s: DraftState<S, V>, a: DraftAction<S, V>) => DraftState<S, V>,
    undefined,
    (): DraftState<S, V> => ({ ...initial, save: "idle", savedAt: null }),
  );
  const key = draftKey(kind, userKey);
  const [hydrated, setHydrated] = React.useState(live);

  // Without a database, resume from this device's copy.
  React.useEffect(() => {
    if (live) return;
    try {
      const stored = parseDraft<S, V>(window.localStorage.getItem(key), isStep);
      if (stored) {
        dispatch({
          type: "hydrate",
          state: { step: stored.step, completed: stored.completed, values: stored.values, savedAt: stored.savedAt },
        });
      }
    } catch {
      // Private mode or storage disabled: carry on without a device copy.
    }
    setHydrated(true);
  }, [key, live, isStep]);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(key, serializeDraft(state));
    } catch {
      // Quota or privacy settings: the draft still works for this visit.
    }
  }, [hydrated, key, state]);

  /**
   * Saves a step: to the database when live (falling back to the device copy when
   * accounts aren't open), else to this device. Returns the server's answer so the
   * form can show field errors.
   */
  const persist = React.useCallback(
    async <T>(
      step: S,
      next: S,
      values: Partial<V> | undefined,
      serverSave?: () => Promise<ApplicationResult<T>>,
    ): Promise<PersistOutcome<T>> => {
      dispatch({ type: "saving" });
      const at = new Date().toISOString();
      if (!live || !serverSave) {
        dispatch({ type: "saved", step, next, values, at, where: "device" });
        return { ok: true };
      }
      try {
        const res = await serverSave();
        if (res.status === "ok") {
          dispatch({ type: "saved", step, next, values, at, where: "server" });
          return { ok: true, data: res.data };
        }
        if (res.status === "unavailable" || res.status === "local") {
          dispatch({ type: "saved", step, next, values, at, where: "device" });
          return { ok: true };
        }
        dispatch({ type: "save-failed" });
        return { ok: false, result: res };
      } catch {
        dispatch({ type: "save-failed" });
        return {
          ok: false,
          result: { status: "error", message: "We couldn't reach JMS. Check your connection and try again." },
        };
      }
    },
    [live],
  );

  const clearDevice = React.useCallback(() => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }, [key]);

  return { state, dispatch, persist, hydrated, clearDevice };
}
