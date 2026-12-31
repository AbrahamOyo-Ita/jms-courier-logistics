import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PortalThemeProvider, PortalThemeScript, usePortalTheme } from "./portal-theme";

const KEY = "jms.portal.theme";

/** A device set to dark mode, the case that used to turn the dashboard dark by itself. */
function deviceIsDark(dark: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: dark, addEventListener() {}, removeEventListener() {} }));
}

function runScript() {
  const code = /<script>([\s\S]*)<\/script>/.exec(renderToStaticMarkup(<PortalThemeScript />))![1]!;
  new Function(code)();
}

function Probe() {
  const { resolved, setPreference } = usePortalTheme();
  return <button onClick={() => setPreference("dark")}>{resolved}</button>;
}

const isDark = () => document.documentElement.classList.contains("dark");

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  deviceIsDark(true);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("dashboard light and dark", () => {
  it("opens light on a device in dark mode, before and after React starts", () => {
    runScript();
    expect(isDark()).toBe(false);
    render(
      <PortalThemeProvider>
        <Probe />
      </PortalThemeProvider>,
    );
    expect(screen.getByRole("button").textContent).toBe("light");
    expect(isDark()).toBe(false);
  });

  it("turns dark by choice and remembers it on the next visit", () => {
    render(
      <PortalThemeProvider>
        <Probe />
      </PortalThemeProvider>,
    );
    act(() => screen.getByRole("button").click());
    expect(isDark()).toBe(true);
    expect(localStorage.getItem(KEY)).toBe("dark");

    cleanup();
    expect(isDark()).toBe(false);
    runScript();
    expect(isDark()).toBe(true);
  });

  it("still follows the device for people who choose that", () => {
    localStorage.setItem(KEY, "system");
    runScript();
    expect(isDark()).toBe(true);
    deviceIsDark(false);
    runScript();
    expect(isDark()).toBe(false);
  });
});
