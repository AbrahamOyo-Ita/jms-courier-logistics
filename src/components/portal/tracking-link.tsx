"use client";

import * as React from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CopyTrackingLink({ id }: { id: string }) {
  const [copied, setCopied] = React.useState(false);
  async function copy() {
    const url = `${location.origin}/track/${id}`;
    try {
      if (navigator.share) await navigator.share({ title: `Track ${id}`, url });
      else await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <Button variant="white" onClick={() => void copy()}>
      <Share2 className="size-4" /> {copied ? "Link shared" : "Share tracking"}
    </Button>
  );
}
