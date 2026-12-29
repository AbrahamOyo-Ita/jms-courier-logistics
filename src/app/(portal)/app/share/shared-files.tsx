"use client";

import * as React from "react";
import Link from "next/link";
import { ImageIcon } from "lucide-react";

import { extractTrackingId } from "@/lib/tracking/tracking-id";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

const SHARE_CACHE = "jms-share-target";

type Shared = { url: string; name: string };

export function SharedFiles({
  title,
  text,
  url,
  fileCount,
}: {
  title: string | null;
  text: string | null;
  url: string | null;
  fileCount: number;
}) {
  const [files, setFiles] = React.useState<Shared[] | null>(null);
  const trackingId = extractTrackingId([title, text, url].filter(Boolean).join(" "));

  React.useEffect(() => {
    const urls: string[] = [];
    (async () => {
      if (!("caches" in window) || fileCount === 0) return setFiles([]);
      const cache = await caches.open(SHARE_CACHE);
      const out: Shared[] = [];
      for (let i = 0; i < fileCount; i++) {
        const res = await cache.match(`/__shared/${i}`);
        if (!res) continue;
        const blob = await res.blob();
        const u = URL.createObjectURL(blob);
        urls.push(u);
        out.push({ url: u, name: decodeURIComponent(res.headers.get("x-filename") ?? `image-${i + 1}`) });
      }
      setFiles(out);
    })();
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [fileCount]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-title font-bold">Shared to JMS</h2>
        <p className="text-muted-foreground">
          Photos shared from other apps land here. Attaching them to a shipment or claim becomes available with
          shipments and claims.
        </p>
      </div>
      {trackingId ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
          <p className="text-sm">
            Found tracking ID <span className="font-mono font-medium">{trackingId}</span>
          </p>
          <Button asChild size="sm" arrow>
            <Link href={`/track/${trackingId}`}>Track it</Link>
          </Button>
        </div>
      ) : null}
      {files === null ? null : files.length === 0 ? (
        <EmptyState
          icon={<ImageIcon />}
          title="Nothing to show"
          description="No images were received. Share photos to JMS from your gallery to see them here."
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {files.map((f) => (
            <li key={f.url} className="overflow-hidden rounded-2xl border bg-card">
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob */}
              <img src={f.url} alt={f.name} className="aspect-square w-full object-cover" />
              <p className="truncate p-2 text-xs text-muted-foreground">{f.name}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
