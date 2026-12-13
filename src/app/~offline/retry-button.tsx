"use client";

import { RotateCw } from "lucide-react";

import { Button } from "@/components/ui/button";

export function RetryButton() {
  return (
    <Button variant="gold" size="lg" className="relative" onClick={() => window.location.reload()}>
      <RotateCw aria-hidden /> Try again
    </Button>
  );
}
