import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";

import { EARLY_INPUT } from "./early-input";

/** What React does when it takes an element over, as far as the script can see. */
const takeOver = (root: Element) => {
  for (const el of [root, ...root.querySelectorAll("*")]) Object.assign(el, { __reactProps$test: {} });
};
const HTML = `<form aria-label="Contact"><input name="who"><textarea name="message"></textarea><button>Send</button></form>`;
const submitted = vi.fn();
const form = () => document.querySelector("form")!;
const type = (name: string, value: string) => {
  const el = form().elements.namedItem(name) as HTMLInputElement;
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
};
const values = (e: Event) =>
  ["who", "message"].map((n) => (e.target as HTMLFormElement).querySelector<HTMLInputElement>(`[name=${n}]`)?.value);
/** React's own listener: only runs once it has taken the form over. */
const listen = (e: Event) => {
  if (!e.defaultPrevented) submitted(values(e));
  e.preventDefault();
};

beforeAll(() => {
  vi.useFakeTimers();
  window.eval(EARLY_INPUT);
  document.addEventListener("submit", listen);
});
afterAll(() => {
  document.removeEventListener("submit", listen);
  vi.useRealTimers();
});
beforeEach(() => {
  vi.clearAllTimers();
  submitted.mockClear();
  document.body.innerHTML = HTML;
});

const pressEarly = () => {
  type("who", "Ada");
  type("message", "Where is my parcel?");
  form().querySelector("button")!.click();
  form().querySelector("button")!.click();
};

it("sends an early press once, with what was typed, however late the page starts", () => {
  pressEarly();
  vi.advanceTimersByTime(45_000);
  expect(submitted).not.toHaveBeenCalled();
  // The form's starting values replace the text, as React Hook Form does.
  for (const name of ["who", "message"]) (form().elements.namedItem(name) as HTMLInputElement).value = "";
  takeOver(form());
  vi.advanceTimersByTime(1000);
  expect(submitted.mock.calls).toEqual([[["Ada", "Where is my parcel?"]]]);
});

it("finds the form again when React draws it a second time", () => {
  pressEarly();
  document.body.innerHTML = `<form aria-label="Newsletter"><input name="email"><button>Go</button></form>${HTML}`;
  const again = document.querySelector('form[aria-label="Contact"]')!;
  takeOver(document.body);
  vi.advanceTimersByTime(1000);
  expect(submitted.mock.calls).toEqual([[["Ada", "Where is my parcel?"]]]);
  expect(again.isConnected).toBe(true);
});

it("leaves a started form, and one with an address of its own, alone", () => {
  takeOver(form());
  form().querySelector("button")!.click();
  expect(submitted).toHaveBeenCalledTimes(1);
  document.body.innerHTML = `<form action="/auth/sign-out" method="post"><button>Log out</button></form>`;
  form().querySelector("button")!.click();
  expect(submitted).toHaveBeenCalledTimes(2);
});
