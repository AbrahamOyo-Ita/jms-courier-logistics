"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";

import type { ApprovalStatus } from "@/lib/auth/access";
import type { AuthActionResult } from "@/lib/auth/schemas";
import {
  ACTION_LABELS,
  allowedActions,
  noteRequired,
  type ApplicationKind,
  type ReviewAction,
} from "@/lib/approvals/transitions";
import { reviewApplication } from "@/server/actions/approvals";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { FormStatus } from "@/components/security/form-status";

const COPY: Record<ReviewAction, { title: string; body: string; variant: "primary" | "destructive" }> = {
  approve: {
    title: "Approve this application?",
    body: "They get access to their portal straight away (jobs, payouts or full business features). This is recorded in the audit log.",
    variant: "primary",
  },
  reject: {
    title: "Reject this application?",
    body: "They can fix the problems and resubmit. Your note is shown to them, so keep it clear and polite.",
    variant: "destructive",
  },
  suspend: {
    title: "Suspend this account?",
    body: "They lose access to jobs and payouts on their next page load until reinstated.",
    variant: "destructive",
  },
};

export function ReviewActions({ kind, id, status }: { kind: ApplicationKind; id: string; status: ApprovalStatus }) {
  const router = useRouter();
  const actions = allowedActions(status);
  const [action, setAction] = React.useState<ReviewAction | null>(null);
  const [note, setNote] = React.useState("");
  const [noteError, setNoteError] = React.useState<string | undefined>();
  const [result, setResult] = React.useState<AuthActionResult | null>(null);
  const [pending, start] = React.useTransition();

  if (actions.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {status === "rejected"
          ? "Rejected. The applicant can edit and resubmit; it returns to this queue when they do."
          : status === "draft"
            ? "Not submitted yet. Nothing to review."
            : "No actions available."}
      </p>
    );
  }

  const label = (a: ReviewAction) => ACTION_LABELS[status][a] ?? a;
  const icon = (a: ReviewAction) =>
    a === "approve" ? (
      status === "suspended" ? (
        <RotateCcw aria-hidden />
      ) : (
        <CheckCircle2 aria-hidden />
      )
    ) : a === "reject" ? (
      <XCircle aria-hidden />
    ) : (
      <Ban aria-hidden />
    );

  const submit = () =>
    start(async () => {
      if (!action) return;
      setResult(null);
      if (noteRequired(action) && !note.trim()) {
        setNoteError(action === "reject" ? "Say why it was rejected" : "Say why it is suspended");
        return;
      }
      setNoteError(undefined);
      const res = await reviewApplication({ kind, id, action, note });
      if (res.status === "ok") {
        toast.success(res.message ?? "Saved");
        setAction(null);
        setNote("");
        router.refresh();
        return;
      }
      if (res.status === "invalid") {
        setNoteError(res.fieldErrors.note?.[0]);
        if (!res.fieldErrors.note) setResult({ status: "error", message: "Check the details and try again." });
        return;
      }
      setResult(res);
    });

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Button
            key={a}
            variant={a === "approve" ? "primary" : "outline"}
            className={a !== "approve" ? "text-[#a51b1b] dark:text-[#f58a8a]" : undefined}
            onClick={() => {
              setAction(a);
              setResult(null);
              setNoteError(undefined);
            }}
          >
            {icon(a)} {label(a)}
          </Button>
        ))}
      </div>
      <Dialog open={action !== null} onOpenChange={(o) => !o && !pending && setAction(null)}>
        {action ? (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {status === "suspended" && action === "approve" ? "Reinstate this account?" : COPY[action].title}
              </DialogTitle>
              <DialogDescription>{COPY[action].body}</DialogDescription>
            </DialogHeader>
            <Field
              label={noteRequired(action) ? "Reason" : "Note (optional)"}
              required={noteRequired(action)}
              error={noteError}
              hint={
                noteRequired(action) ? "Shown to the applicant and kept in the audit log." : "Kept with the review."
              }
            >
              {(p) => (
                <Textarea {...p} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} rows={4} />
              )}
            </Field>
            <FormStatus result={result} />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" disabled={pending}>
                  Cancel
                </Button>
              </DialogClose>
              <Button variant={COPY[action].variant} loading={pending} onClick={submit}>
                {label(action)}
              </Button>
            </DialogFooter>
          </DialogContent>
        ) : null}
      </Dialog>
    </>
  );
}
