"use client";

import * as React from "react";

import { useWords } from "@/components/marketing/words";
import { publicText } from "@/lib/content/public-text";

/**
 * Confirmed values for "[PLACEHOLDER: …]" tokens (set in /admin/placeholders). The
 * marketing layout loads them once. A token rendered through <Badge variant="placeholder">
 * or <RichText> shows the confirmed value; without one, a plain sentence or nothing
 * (lib/content/public-text.ts). Nobody is ever shown the tag itself.
 */
const PlaceholderValues = React.createContext<Record<string, string>>({});

export function PlaceholderValuesProvider({
  values,
  children,
}: {
  values: Record<string, string>;
  children: React.ReactNode;
}) {
  return <PlaceholderValues.Provider value={values}>{children}</PlaceholderValues.Provider>;
}

/** The confirmed value for a token, or its stand-in. */
export function PlaceholderSlot({
  token,
  standIn,
}: {
  token: string;
  /** What people see until the fact is confirmed, if it needs more than a sentence. */
  standIn?: React.ReactNode;
}) {
  const values = React.useContext(PlaceholderValues);
  const t = useWords();
  return <>{values[token.trim()] ?? standIn ?? t(publicText(token.trim()) ?? "")}</>;
}

/** Wraps a label or a box around a fact: with no confirmed value and no stand-in, the whole thing is left out. */
export function WhenKnown({ token, children }: { token: string; children: React.ReactNode }) {
  const values = React.useContext(PlaceholderValues);
  return values[token.trim()] || publicText(token.trim()) ? <>{children}</> : null;
}
