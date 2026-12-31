/** Puts live values into editable wording: fill("A {kg} kg box", { kg: 2 }). Unknown names are left as they are. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
}

/** The {names} in a text, which an edit must keep. */
export const slots = (text: string): string[] => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))];
