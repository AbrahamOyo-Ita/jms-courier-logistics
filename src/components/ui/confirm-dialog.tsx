"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Asks before something that cannot be undone, in our own dialog instead of the
 * browser's. Callable from any event handler:
 *
 *   if (!(await confirmDialog({ title: "Delete this address?", confirmLabel: "Delete", danger: true }))) return;
 *   const reason = await reasonDialog({ title: "Cancel this job?", label: "Reason" }); // null when dismissed
 *
 * <ConfirmHost /> is mounted once, in the portal shell.
 */
type ConfirmOptions = {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};
type ReasonOptions = ConfirmOptions & { label?: string; placeholder?: string; minLength?: number };
type Request = ReasonOptions & { withReason: boolean; resolve: (value: string | null) => void };

let present: ((request: Request) => void) | null = null;

function ask(options: ReasonOptions, withReason: boolean): Promise<string | null> {
  return new Promise((resolve) => {
    // No host on this page: do nothing rather than act without the person's answer.
    if (!present) {
      console.error("ConfirmHost is not mounted");
      resolve(null);
      return;
    }
    present({ ...options, withReason, resolve });
  });
}

export const confirmDialog = async (options: ConfirmOptions): Promise<boolean> => (await ask(options, false)) !== null;

/** Resolves to the trimmed reason, or null when the person backs out. */
export const reasonDialog = (options: ReasonOptions): Promise<string | null> => ask(options, true);

export function ConfirmHost() {
  const [request, setRequest] = React.useState<Request | null>(null);
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const pending = React.useRef<Request | null>(null);
  const id = React.useId();

  const settle = React.useCallback((value: string | null) => {
    pending.current?.resolve(value);
    pending.current = null;
    setOpen(false);
  }, []);

  React.useEffect(() => {
    present = (next) => {
      pending.current?.resolve(null);
      pending.current = next;
      setReason("");
      setRequest(next);
      setOpen(true);
    };
    return () => {
      present = null;
      pending.current?.resolve(null);
      pending.current = null;
    };
  }, []);

  if (!request) return null;
  const min = request.minLength ?? 3;
  const ready = !request.withReason || reason.trim().length >= min;
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : settle(null))}>
      <DialogContent>
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            // The dialog is a React child of the page's form tree through the portal.
            e.stopPropagation();
            if (ready) settle(request.withReason ? reason.trim() : "");
          }}
        >
          <DialogHeader>
            <DialogTitle>{request.title}</DialogTitle>
            <DialogDescription className={request.description ? undefined : "sr-only"}>
              {request.description ?? "Please confirm to continue."}
            </DialogDescription>
          </DialogHeader>
          {request.withReason ? (
            <div className="grid gap-2">
              <Label htmlFor={id}>{request.label ?? "Reason"}</Label>
              <Textarea
                id={id}
                autoFocus
                rows={3}
                maxLength={500}
                value={reason}
                placeholder={request.placeholder}
                aria-describedby={`${id}-hint`}
                onChange={(e) => setReason(e.target.value)}
              />
              <p id={`${id}-hint`} className="text-xs text-muted-foreground">
                At least {min} characters.
              </p>
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => settle(null)}>
              {request.cancelLabel ?? "Go back"}
            </Button>
            <Button type="submit" variant={request.danger ? "destructive" : "primary"} disabled={!ready}>
              {request.confirmLabel ?? "Confirm"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
