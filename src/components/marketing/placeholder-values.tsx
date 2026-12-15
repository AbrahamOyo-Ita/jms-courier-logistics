"use client";

import * as React from "react";

/**
 * Confirmed values for "[PLACEHOLDER: …]" tokens (set in /admin/placeholders). The
 * marketing layout loads them once; any placeholder tag rendered through <Badge
 * variant="placeholder"> or <RichText> then shows the confirmed value instead.
 */
const PlaceholderValues = React.createContext<Record<string, string>>({});

export function PlaceholderValuesProvider({ values, children }: { values: Record<string, string>; children: React.ReactNode }) {
  return <PlaceholderValues.Provider value={values}>{children}</PlaceholderValues.Provider>;
}

export function usePlaceholderValue(token: string): string | undefined {
  return React.useContext(PlaceholderValues)[token.trim()];
}

/** Renders the confirmed value for a token, or `fallback` (the visible tag) when there is none. */
export function PlaceholderSlot({ token, fallback }: { token: string; fallback: React.ReactNode }) {
  const value = usePlaceholderValue(token);
  return <>{value ?? fallback}</>;
}
