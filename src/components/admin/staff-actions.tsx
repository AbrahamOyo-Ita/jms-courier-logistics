"use client";

import { Ban, UserMinus } from "lucide-react";

import { removeStaffRole, revokeStaffInvite } from "@/server/actions/staff";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/security/security-buttons";

export function RevokeInviteButton({ inviteId, email }: { inviteId: string; email: string }) {
  return (
    <ConfirmAction
      trigger={
        <Button variant="outline" size="sm">
          <Ban aria-hidden /> Revoke
        </Button>
      }
      title="Revoke this invite?"
      description={`The invite link sent to ${email} will stop working. You can invite them again later.`}
      confirmLabel="Revoke invite"
      run={() => revokeStaffInvite({ inviteId })}
    />
  );
}

export function RemoveRoleButton({ userRoleId, role, name }: { userRoleId: string; role: string; name: string }) {
  return (
    <ConfirmAction
      trigger={
        <Button variant="ghost" size="sm" aria-label={`Remove ${role} from ${name}`}>
          <UserMinus aria-hidden /> Remove
        </Button>
      }
      title={`Remove ${role}?`}
      description={`${name} loses this role on their next page load. This is recorded in the audit log.`}
      confirmLabel="Remove role"
      run={() => removeStaffRole({ userRoleId })}
    />
  );
}
