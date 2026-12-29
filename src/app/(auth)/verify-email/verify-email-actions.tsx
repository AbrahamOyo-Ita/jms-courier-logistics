"use client";

import * as React from "react";

import { resendSignupEmail } from "@/server/actions/auth";
import { FormStatus } from "@/components/auth/form-status";
import { ResendButton } from "@/components/auth/resend-button";
import { statusFromResult, type StatusMessage } from "@/components/auth/form-helpers";

export function VerifyEmailActions({ email, next }: { email: string; next: string | null }) {
  const [status, setStatus] = React.useState<StatusMessage>(null);
  return (
    <div className="flex flex-col gap-4">
      <ResendButton
        size="lg"
        className="w-full"
        label="Resend the email"
        startCoolingDown
        onResend={() => resendSignupEmail({ email, next: next ?? undefined })}
        onResult={(r) => setStatus(statusFromResult(r))}
      />
      <FormStatus tone={status?.tone}>{status?.text}</FormStatus>
    </div>
  );
}
