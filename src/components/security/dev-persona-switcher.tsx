"use client";

import * as React from "react";

import { DEV_PERSONA_COOKIE, DEV_PERSONAS, isDevPersona } from "@/lib/auth/dev-personas";
import { SelectBox } from "@/components/ui/select";

const OPTIONS = Object.entries(DEV_PERSONAS).map(([value, p]) => ({ value, label: p.label }));

function readPersona(): string {
  const m = document.cookie.match(new RegExp(`(?:^|; )${DEV_PERSONA_COOKIE}=([^;]*)`));
  const v = m ? decodeURIComponent(m[1]!) : "";
  return isDevPersona(v) ? v : "all";
}

/**
 * Local dev preview only (the shell renders it only when the server says the session is
 * a dev persona): pick who you are and reload. Never shown on production.
 */
export function DevPersonaSwitcher() {
  const [value, setValue] = React.useState<string | undefined>(undefined);
  React.useEffect(() => setValue(readPersona()), []);
  return (
    <SelectBox
      size="sm"
      aria-label="Dev preview persona"
      value={value}
      placeholder="Every role (approved)"
      options={OPTIONS}
      className="h-7 max-w-56 min-w-0 border-[#6b3f00]/30 bg-white/70 text-xs text-[#6b3f00]"
      onValueChange={(v) => {
        setValue(v);
        document.cookie = `${DEV_PERSONA_COOKIE}=${encodeURIComponent(v)}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
        window.location.reload();
      }}
    />
  );
}
