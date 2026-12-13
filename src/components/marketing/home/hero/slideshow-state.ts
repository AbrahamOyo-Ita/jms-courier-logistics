/**
 * Hero slideshow state. A slide only becomes current once its image has loaded, so a
 * crossfade never reveals an empty background, even on a slow connection: until then
 * the current slide stays up (its Ken Burns carries on) and the request is `target`.
 */
export type SlideshowState = {
  count: number;
  current: number;
  /** The slide fading out underneath the current one, until the crossfade settles. */
  previous: number | null;
  /** A slide that was asked for but has not loaded yet. */
  target: number | null;
  /** Slides whose layer is mounted AND whose image has decoded. Only these may become current. */
  loaded: readonly number[];
};

export type SlideshowAction =
  | { type: "loaded"; index: number }
  | { type: "unloaded"; index: number }
  | { type: "go"; index: number }
  | { type: "step"; delta: 1 | -1 }
  /** Autoplay timer ended. Ignored while a slide the user asked for is still loading. */
  | { type: "advance" }
  | { type: "settled" };

export function initialSlideshow(count: number): SlideshowState {
  return { count, current: 0, previous: null, target: null, loaded: [] };
}

const wrap = (i: number, n: number) => ((i % n) + n) % n;

function commit(s: SlideshowState, index: number): SlideshowState {
  return { ...s, previous: s.current, current: index, target: null };
}

function go(s: SlideshowState, index: number): SlideshowState {
  const i = wrap(index, s.count);
  if (i === s.current) return s.target === null ? s : { ...s, target: null };
  return s.loaded.includes(i) ? commit(s, i) : { ...s, target: i };
}

export function slideshowReducer(s: SlideshowState, a: SlideshowAction): SlideshowState {
  switch (a.type) {
    case "loaded": {
      if (s.loaded.includes(a.index)) return s;
      const next = { ...s, loaded: [...s.loaded, a.index] };
      return next.target === a.index ? commit(next, a.index) : next;
    }
    case "unloaded":
      return s.loaded.includes(a.index) ? { ...s, loaded: s.loaded.filter((i) => i !== a.index) } : s;
    case "go":
      return go(s, a.index);
    case "step":
      return go(s, (s.target ?? s.current) + a.delta);
    case "advance":
      return s.target !== null ? s : go(s, s.current + 1);
    case "settled":
      return s.previous === null ? s : { ...s, previous: null };
  }
}

/** Slides whose layers are in the DOM: current, the one fading out, the one requested, and the next (preloading). */
export function mountedSlides(s: SlideshowState, preloadNext: boolean): number[] {
  const set = new Set<number>([s.current]);
  if (s.previous !== null) set.add(s.previous);
  if (s.target !== null) set.add(s.target);
  if (preloadNext && s.count > 1) set.add(wrap(s.current + 1, s.count));
  return [...set];
}
