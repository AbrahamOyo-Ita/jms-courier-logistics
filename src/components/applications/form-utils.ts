import type { ApplicationResult } from "@/lib/applications/result";

type FormLike = {
  setError: (name: never, error: { message: string }) => void;
  getValues: () => unknown;
};

/**
 * Puts a failed server answer on a React Hook Form: field errors on their fields,
 * anything else returned as a form-level message.
 */
export function applyServerResult(
  form: FormLike,
  res: Exclude<ApplicationResult<unknown>, { status: "ok" }>,
): string | null {
  if (res.status !== "invalid") return res.message;
  const values = (form.getValues() ?? {}) as Record<string, unknown>;
  let placed = false;
  for (const [key, messages] of Object.entries(res.fieldErrors)) {
    const top = key.split(".")[0]!;
    if (!messages?.[0] || !(top in values)) continue;
    form.setError(key as never, { message: messages[0] });
    placed = true;
  }
  return placed ? null : (res.message ?? Object.values(res.fieldErrors).flat()[0] ?? "Please check your answers.");
}
