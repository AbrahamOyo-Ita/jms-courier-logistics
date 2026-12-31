"use client";

import * as React from "react";

export type ThemePreference = "light" | "dark" | "system";

const STORAGE_KEY = "jms.portal.theme";

/** Every dashboard opens light. Dark, or following the device, is each person's own choice. */
const DEFAULT_THEME: ThemePreference = "light";

type Ctx = { preference: ThemePreference; resolved: "light" | "dark"; setPreference: (p: ThemePreference) => void };
const PortalThemeContext = React.createContext<Ctx | null>(null);

export function usePortalTheme() {
  const ctx = React.useContext(PortalThemeContext);
  if (!ctx) throw new Error("usePortalTheme must be used inside <PortalThemeProvider>");
  return ctx;
}

/**
 * Inline script that applies the stored theme before first paint (no flash).
 * Rendered by portal layouts only, so the marketing site always stays light.
 */
export function PortalThemeScript() {
  const code = `(function(){try{var p=localStorage.getItem("${STORAGE_KEY}")||"${DEFAULT_THEME}";var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}

/**
 * Light/dark for portals. Toggles `.dark` on <html> (so Radix portals such as dialogs
 * and sheets inherit it) and removes it again when the user leaves the portal.
 */
export function PortalThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPref] = React.useState<ThemePreference>(DEFAULT_THEME);
  const [systemDark, setSystemDark] = React.useState(false);

  React.useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as ThemePreference | null;
    if (stored === "light" || stored === "dark" || stored === "system") setPref(stored);
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const resolved = preference === "system" ? (systemDark ? "dark" : "light") : preference;

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", resolved === "dark");
  }, [resolved]);

  // Leaving the portal (client navigation to marketing): back to light.
  React.useEffect(() => () => document.documentElement.classList.remove("dark"), []);

  const setPreference = React.useCallback((p: ThemePreference) => {
    localStorage.setItem(STORAGE_KEY, p);
    setPref(p);
  }, []);

  const value = React.useMemo(() => ({ preference, resolved, setPreference }), [preference, resolved, setPreference]);
  return <PortalThemeContext.Provider value={value}>{children}</PortalThemeContext.Provider>;
}
