import * as React from "react";
import { LogOut } from "lucide-react";

import { Button, type ButtonProps } from "@/components/ui/button";

/**
 * Signs out this device. A plain form POST to /auth/sign-out: works without JavaScript
 * and can't be triggered by a link or a prefetch.
 */
export function SignOutButton({
  children = "Sign out",
  variant = "outline",
  className,
  ...props
}: Omit<ButtonProps, "type" | "asChild" | "onClick">) {
  return (
    <form action="/auth/sign-out" method="post" className="contents">
      <Button type="submit" variant={variant} className={className} {...props}>
        <LogOut aria-hidden />
        {children}
      </Button>
    </form>
  );
}
