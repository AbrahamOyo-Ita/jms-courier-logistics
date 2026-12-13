import Link from "next/link";
import { Compass } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-svh place-items-center bg-slate-50 p-3">
      <section className="flex w-full max-w-lg flex-col items-center gap-5 rounded-4xl bg-card px-6 py-12 text-center shadow-soft">
        <span className="grid size-16 place-items-center rounded-full bg-accent text-blue-700">
          <Compass className="size-7" aria-hidden />
        </span>
        <div className="flex flex-col gap-2">
          <p className="font-mono text-sm text-muted-foreground">404</p>
          <h1 className="text-title font-bold">We couldn&apos;t find that page</h1>
          <p className="text-muted-foreground">
            It may have moved, or it isn&apos;t built yet. If you were tracking a parcel, check the tracking ID and try
            again.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild arrow>
            <Link href="/">Go home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/track">Track a parcel</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
