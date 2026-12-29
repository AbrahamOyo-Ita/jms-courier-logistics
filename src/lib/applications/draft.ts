/**
 * Wizard draft state shared by the rider and courier applications. Pure, so the
 * navigation and save rules are unit-tested; the hook in
 * src/components/applications/use-application-draft.ts wires it to React and
 * localStorage.
 */

export type SaveState = "idle" | "saving" | "saved-server" | "saved-device" | "error";

export type DraftState<S extends string, V extends object> = {
  step: S;
  /** Steps saved at least once (drives the Stepper's "completed" marks). */
  completed: S[];
  values: V;
  save: SaveState;
  savedAt: string | null;
};

export type DraftAction<S extends string, V extends object> =
  | { type: "goto"; step: S }
  | { type: "saving" }
  | { type: "saved"; step: S; next: S; values?: Partial<V>; at: string; where: "server" | "device" }
  | { type: "save-failed" }
  | { type: "complete"; step: S }
  | { type: "hydrate"; state: Pick<DraftState<S, V>, "step" | "completed" | "values" | "savedAt"> };

export function draftReducer<S extends string, V extends object>(
  state: DraftState<S, V>,
  action: DraftAction<S, V>,
): DraftState<S, V> {
  switch (action.type) {
    case "goto":
      return { ...state, step: action.step };
    case "saving":
      return { ...state, save: "saving" };
    case "saved":
      return {
        ...state,
        step: action.next,
        values: action.values ? { ...state.values, ...action.values } : state.values,
        completed: state.completed.includes(action.step) ? state.completed : [...state.completed, action.step],
        save: action.where === "server" ? "saved-server" : "saved-device",
        savedAt: action.at,
      };
    case "save-failed":
      return { ...state, save: "error" };
    case "complete":
      return state.completed.includes(action.step) ? state : { ...state, completed: [...state.completed, action.step] };
    case "hydrate":
      return { ...state, ...action.state, save: "idle" };
  }
}

/** The furthest a user may jump to: any completed step, or the first not yet completed. */
export function canVisit<S extends string>(order: readonly S[], completed: readonly S[], target: S): boolean {
  const idx = order.indexOf(target);
  if (idx < 0) return false;
  const firstOpen = order.findIndex((s) => !completed.includes(s));
  return completed.includes(target) || firstOpen === -1 || idx <= firstOpen;
}

export function stepAfter<S extends string>(order: readonly S[], step: S): S {
  const i = order.indexOf(step);
  return order[Math.min(i + 1, order.length - 1)]!;
}

export function stepBefore<S extends string>(order: readonly S[], step: S): S {
  const i = order.indexOf(step);
  return order[Math.max(i - 1, 0)]!;
}

// ---------------------------------------------------------------------------------
// Device copy (localStorage)
// ---------------------------------------------------------------------------------

const VERSION = 1;

export type StoredDraft<S extends string, V extends object> = {
  v: typeof VERSION;
  step: S;
  completed: S[];
  values: V;
  savedAt: string | null;
};

export function serializeDraft<S extends string, V extends object>(s: DraftState<S, V>): string {
  const out: StoredDraft<S, V> = {
    v: VERSION,
    step: s.step,
    completed: s.completed,
    values: s.values,
    savedAt: s.savedAt,
  };
  return JSON.stringify(out);
}

/**
 * Reads a stored draft defensively: unknown versions, unknown steps or corrupt JSON
 * give null, so a bad copy can never break the wizard.
 */
export function parseDraft<S extends string, V extends object>(
  raw: string | null | undefined,
  isStep: (v: unknown) => v is S,
): StoredDraft<S, V> | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<StoredDraft<S, V>>;
    if (!d || d.v !== VERSION || !isStep(d.step)) return null;
    if (!d.values || typeof d.values !== "object" || Array.isArray(d.values)) return null;
    return {
      v: VERSION,
      step: d.step,
      completed: Array.isArray(d.completed) ? d.completed.filter(isStep) : [],
      values: d.values as V,
      savedAt: typeof d.savedAt === "string" ? d.savedAt : null,
    };
  } catch {
    return null;
  }
}

/** Storage key: per application kind and per user, so shared devices don't mix drafts. */
export function draftKey(kind: "rider" | "courier", userKey: string): string {
  return `jms-apply-${kind}:${userKey}`;
}
