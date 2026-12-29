/**
 * Fallback for the first streamed section under a hero. Without it the closing banner and
 * footer show directly under the hero, then jump down when the sections arrive (CLS).
 */
export function BelowFold() {
  return <div aria-hidden className="min-h-svh" />;
}
