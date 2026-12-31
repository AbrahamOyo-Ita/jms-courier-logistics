import * as React from "react";

/**
 * Puts edited wording into a page. The words a page was built with stay in the code; staff
 * changes are looked up by those words. `applyEdits` walks what a server component returns and
 * swaps every string that has an edit, in children, props, lists and objects alike, then does
 * the same inside each server component below it. Client components are left closed: they get
 * their edited props.
 *
 * With no edits the page is returned untouched, so an unedited page costs nothing.
 */
export type Edits = {
  /** Built-in wording → new wording. */
  exact: ReadonlyMap<string, string>;
  /** Parts replaced inside any text or link: the phone number and the email address. */
  parts?: readonly (readonly [from: string, to: string])[];
};

const CLIENT = Symbol.for("react.client.reference");

export const hasEdits = (e: Edits) => e.exact.size > 0 || Boolean(e.parts?.length);

export function editText(text: string, edits: Edits): string {
  const swapped = edits.exact.get(text);
  let out = swapped ?? text;
  for (const [from, to] of edits.parts ?? []) if (out.includes(from)) out = out.replaceAll(from, to);
  return out;
}

const isPlainObject = (v: object) => {
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

function walk(node: unknown, edits: Edits): unknown {
  if (typeof node === "string") return editText(node, edits);
  if (node === null || typeof node !== "object") return node;
  if (React.isValidElement(node)) return walkElement(node as React.ReactElement<Record<string, unknown>>, edits);
  if (Array.isArray(node)) {
    let changed = false;
    const next = node.map((n) => {
      const w = walk(n, edits);
      if (w !== n) changed = true;
      return w;
    });
    return changed ? next : node;
  }
  if (!isPlainObject(node)) return node;
  let changed = false;
  const next: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(node)) {
    next[k] = walk(v, edits);
    if (next[k] !== v) changed = true;
  }
  return changed ? next : node;
}

type Fn = (props: Record<string, unknown>) => unknown;
type EditedProps = Record<string, unknown> & { __of: Fn; __edits: Edits };

/**
 * Server components only: a client component is a reference to code that runs in the browser.
 * Radix's Slottable is left alone too. Its parent looks for it by type, and it only passes its
 * children on, which are edited already.
 */
const isServerComponent = (type: unknown): type is Fn =>
  typeof type === "function" &&
  (type as { $$typeof?: symbol }).$$typeof !== CLIENT &&
  !("__radixId" in type) &&
  type !== (Edited as unknown);

function walkElement(el: React.ReactElement<Record<string, unknown>>, edits: Edits): React.ReactElement {
  const props = walk(el.props, edits) as Record<string, unknown>;
  const inside = isServerComponent(el.type);
  if (!inside && props === el.props) return el;
  const next = inside
    ? React.createElement(Edited, { ...props, key: el.key, __of: el.type as Fn, __edits: edits })
    : React.createElement(el.type, { ...props, key: el.key });
  // Development only: React marks children written side by side as not needing keys. Keep that.
  const from = (el as unknown as { _store?: { validated: number } })._store;
  const to = (next as unknown as { _store?: { validated: number } })._store;
  if (from && to) to.validated = from.validated;
  return next;
}

/**
 * Runs one server component and edits what it returns. It carries the component's own props, so
 * a parent that reads or adds some (a button around a link) finds them where it expects them.
 * Not async, so hooks and `use` still work inside.
 */
function Edited({ __of, __edits, ...props }: EditedProps): React.ReactNode {
  const out = __of(props);
  return (out instanceof Promise ? out.then((o) => walk(o, __edits)) : walk(out, __edits)) as React.ReactNode;
}

export function applyEdits<T>(node: T, edits: Edits): T {
  return hasEdits(edits) ? (walk(node, edits) as T) : node;
}
