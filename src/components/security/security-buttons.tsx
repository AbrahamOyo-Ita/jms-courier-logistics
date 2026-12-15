"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, Trash2 } from "lucide-react";
import { toast } from "sonner";

import type { AuthActionResult } from "@/lib/auth/schemas";
import { removeTwoFactor, signOutOtherDevices } from "@/server/actions/security";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FormStatus } from "@/components/security/form-status";

/** Confirm dialog wrapper for destructive security and admin actions. */
export function ConfirmAction({
  trigger,
  title,
  description,
  confirmLabel,
  run,
}: {
  trigger: React.ReactNode;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  run: () => Promise<AuthActionResult>;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, start] = React.useTransition();
  const [result, setResult] = React.useState<AuthActionResult | null>(null);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setResult(null);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <FormStatus result={result} />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant="destructive"
            loading={pending}
            onClick={() =>
              start(async () => {
                const res = await run();
                if (res.status === "ok") {
                  setOpen(false);
                  toast.success(res.message ?? "Done");
                  router.refresh();
                } else setResult(res);
              })
            }
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SignOutOthersButton({ disabled }: { disabled?: boolean }) {
  return (
    <ConfirmAction
      trigger={
        <Button variant="outline" size="sm" disabled={disabled}>
          <LogOut aria-hidden /> Sign out other devices
        </Button>
      }
      title="Sign out every other device?"
      description="Phones, tablets and computers signed in to your JMS account will be signed out. This device stays signed in."
      confirmLabel="Sign out others"
      run={() => signOutOtherDevices()}
    />
  );
}

export function RemoveFactorButton({ factorId, name }: { factorId: string; name: string }) {
  return (
    <ConfirmAction
      trigger={
        <Button variant="outline" size="sm">
          <Trash2 aria-hidden /> Remove
        </Button>
      }
      title="Remove two-factor authentication?"
      description={`“${name}” will no longer be asked for when you sign in. Your account will be protected by your password only.`}
      confirmLabel="Remove"
      run={() => removeTwoFactor({ factorId })}
    />
  );
}
