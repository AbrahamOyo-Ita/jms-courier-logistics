/** The maps hand a pair of cities to the quote form, on this page or the next one. */
export type PickedRoute = { from: string; to: string };

const EVENT = "jms:pick-route";
const KEY = "jms.pickedRoute";

export function pickRoute(from: string, to: string) {
  const route: PickedRoute = { from, to };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(route));
  } catch {
    // Private mode: a form on the same page still gets the event.
  }
  document.dispatchEvent(new CustomEvent<PickedRoute>(EVENT, { detail: route }));
}

/** Calls back with a route picked before the form was ready, and with every one after. */
export function onPickedRoute(onPick: (route: PickedRoute) => void): () => void {
  const take = (route: PickedRoute) => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      // Nothing was stored.
    }
    onPick(route);
  };
  try {
    const waiting = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as PickedRoute | null;
    if (typeof waiting?.from === "string" && typeof waiting.to === "string") take(waiting);
  } catch {
    // Ignore corrupt storage.
  }
  const listen = (e: Event) => take((e as CustomEvent<PickedRoute>).detail);
  document.addEventListener(EVENT, listen);
  return () => document.removeEventListener(EVENT, listen);
}
