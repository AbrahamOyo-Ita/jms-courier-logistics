"use client";

import * as React from "react";
import "mapbox-gl/dist/mapbox-gl.css";
import { MapPin, MapPinOff } from "lucide-react";

import { cn } from "@/lib/utils";
import { mapboxProvider } from "@/lib/maps/mapbox";
import type { LngLat, MapHandle, MapMarker, MapProvider, MapRoute } from "@/lib/maps/types";
import { DEFAULT_MAP_CENTER } from "@/lib/maps/types";
import { Skeleton } from "@/components/ui/skeleton";

type MapViewProps = {
  ariaLabel: string;
  center?: LngLat;
  zoom?: number;
  markers?: MapMarker[];
  routes?: MapRoute[];
  /** Fit the viewport to all markers and route points. */
  fit?: boolean;
  interactive?: boolean;
  provider?: MapProvider;
  className?: string;
};

/**
 * Provider-agnostic map. Renders a text fallback (with the marker list, so the
 * information is never lost) when no map token is configured or the map fails.
 */
function MapView({
  ariaLabel,
  center = DEFAULT_MAP_CENTER,
  zoom = 5.5,
  markers = [],
  routes = [],
  fit = true,
  interactive = true,
  provider = mapboxProvider,
  className,
}: MapViewProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const handle = React.useRef<MapHandle | null>(null);
  const [state, setState] = React.useState<"loading" | "ready" | "unconfigured" | "error">(
    provider.isConfigured() ? "loading" : "unconfigured",
  );

  React.useEffect(() => {
    if (!provider.isConfigured() || !ref.current) return;
    let cancelled = false;
    provider
      .create(ref.current, { center, zoom, interactive, ariaLabel })
      .then((h) => {
        if (cancelled) return h.destroy();
        handle.current = h;
        setState("ready");
      })
      .catch(() => !cancelled && setState("error"));
    return () => {
      cancelled = true;
      handle.current?.destroy();
      handle.current = null;
    };
    // The map is created once; markers/routes update through the handle below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  React.useEffect(() => {
    const h = handle.current;
    if (state !== "ready" || !h) return;
    h.setMarkers(markers);
    h.setRoutes(routes);
    if (fit) h.fitTo([...markers.map((m) => m.position), ...routes.flatMap((r) => r.path)]);
  }, [state, markers, routes, fit]);

  if (state === "unconfigured" || state === "error") {
    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn("flex min-h-56 flex-col gap-3 rounded-2xl border border-dashed bg-muted/50 p-5", className)}
      >
        <p className="flex items-center gap-2 text-sm font-medium">
          <MapPinOff className="size-4 text-muted-foreground" aria-hidden />
          {state === "error" ? "The map could not load." : "Map preview unavailable (no map token configured)."}
        </p>
        {markers.length ? (
          <ul className="flex flex-col gap-2 text-sm">
            {markers.map((m) => (
              <li key={m.id} className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>
                  {m.label}{" "}
                  <span className="font-mono text-xs text-muted-foreground">
                    {m.position.lat.toFixed(4)}, {m.position.lng.toFixed(4)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn("relative isolate min-h-56 overflow-hidden rounded-2xl border", className)}>
      <div ref={ref} className="absolute inset-0" />
      {state === "loading" ? <Skeleton className="absolute inset-0 rounded-none" aria-hidden /> : null}
    </div>
  );
}

export { MapView };
