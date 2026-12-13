import { describe, expect, it } from "vitest";

import { initialSlideshow, mountedSlides, slideshowReducer as r, type SlideshowState } from "./slideshow-state";

const loadedAll = (n: number): SlideshowState => ({
  ...initialSlideshow(n),
  loaded: Array.from({ length: n }, (_, i) => i),
});

describe("hero slideshow state", () => {
  it("starts on slide 1 and preloads slide 2 only", () => {
    const s = initialSlideshow(10);
    expect(s.current).toBe(0);
    expect(mountedSlides(s, true).sort()).toEqual([0, 1]);
    expect(mountedSlides(s, false)).toEqual([0]);
  });

  it("waits for an unloaded slide before switching (no empty flash)", () => {
    let s = r(initialSlideshow(10), { type: "loaded", index: 0 });
    s = r(s, { type: "step", delta: 1 });
    expect(s.current).toBe(0);
    expect(s.target).toBe(1);
    s = r(s, { type: "loaded", index: 1 });
    expect(s.current).toBe(1);
    expect(s.previous).toBe(0);
    expect(s.target).toBeNull();
  });

  it("switches immediately when the image is already loaded", () => {
    const s = r(loadedAll(10), { type: "go", index: 4 });
    expect(s).toMatchObject({ current: 4, previous: 0, target: null });
  });

  it("keeps the fading slide mounted until the crossfade settles", () => {
    let s = r(loadedAll(10), { type: "go", index: 4 });
    expect(mountedSlides(s, true).sort((a, b) => a - b)).toEqual([0, 4, 5]);
    s = r(s, { type: "settled" });
    expect(s.previous).toBeNull();
    expect(mountedSlides(s, true).sort((a, b) => a - b)).toEqual([4, 5]);
  });

  it("wraps around both ways", () => {
    let s = r(loadedAll(10), { type: "step", delta: -1 });
    expect(s.current).toBe(9);
    s = r(s, { type: "step", delta: 1 });
    expect(s.current).toBe(0);
  });

  it("stepping again while waiting moves the target, not the visible slide", () => {
    let s = r(initialSlideshow(10), { type: "step", delta: 1 });
    s = r(s, { type: "step", delta: 1 });
    expect(s).toMatchObject({ current: 0, target: 2 });
  });

  it("going back to the visible slide cancels a pending request", () => {
    let s = r(initialSlideshow(10), { type: "go", index: 6 });
    s = r(s, { type: "go", index: 0 });
    expect(s.target).toBeNull();
    s = r(s, { type: "loaded", index: 6 });
    expect(s.current).toBe(0);
  });

  it("a slide whose layer was unmounted must load again before it shows", () => {
    let s = r(loadedAll(10), { type: "unloaded", index: 5 });
    s = r(s, { type: "go", index: 5 });
    expect(s).toMatchObject({ current: 0, target: 5 });
    s = r(s, { type: "loaded", index: 5 });
    expect(s.current).toBe(5);
  });

  it("autoplay does not push past a slide the user is waiting for", () => {
    let s = r(loadedAll(10), { type: "unloaded", index: 2 });
    s = r(s, { type: "go", index: 2 });
    s = r(s, { type: "advance" });
    expect(s).toMatchObject({ current: 0, target: 2 });
    s = r(s, { type: "loaded", index: 2 });
    expect(s.current).toBe(2);
    s = r(s, { type: "advance" });
    expect(s.current).toBe(3);
  });

  it("a single slide never changes", () => {
    const s = r(loadedAll(1), { type: "step", delta: 1 });
    expect(s.current).toBe(0);
    expect(mountedSlides(s, true)).toEqual([0]);
  });
});
