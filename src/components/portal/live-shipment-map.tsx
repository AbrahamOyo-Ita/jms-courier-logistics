"use client";

import * as React from "react";
import dynamic from "next/dynamic";

import type { LngLat, MapMarker } from "@/lib/maps/types";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const MapView = dynamic(() => import("@/components/ui/map-view").then((mod) => mod.MapView), {
  ssr: false,
  loading: () => <div className="h-60 animate-pulse rounded-2xl bg-muted" aria-label="Loading shipment map" />,
});

export function LiveShipmentMap({
  shipmentId,
  origin,
  destination,
  originLabel,
  destinationLabel,
  live,
}: {
  shipmentId: string;
  origin: LngLat | null;
  destination: LngLat | null;
  originLabel: string;
  destinationLabel: string;
  live: boolean;
}) {
  const [rider, setRider] = React.useState<LngLat | null>(null);
  React.useEffect(() => {
    if (!live) return;
    const db = getSupabaseBrowserClient();
    let active = true;
    const refresh = async () => {
      const { data } = await db.from("rider_locations").select("lat,lng").eq("shipment_id", shipmentId).maybeSingle();
      const location = data as unknown as LngLat | null;
      if (active && location && typeof location.lat === "number" && typeof location.lng === "number")
        setRider(location);
    };
    void refresh();
    const channel = db
      .channel(`shipment-rider-${shipmentId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rider_locations", filter: `shipment_id=eq.${shipmentId}` },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      active = false;
      void db.removeChannel(channel);
    };
  }, [live, shipmentId]);
  const markers: MapMarker[] = [];
  if (origin) markers.push({ id: "origin", kind: "pickup", position: origin, label: `Origin: ${originLabel}` });
  if (destination)
    markers.push({
      id: "destination",
      kind: "dropoff",
      position: destination,
      label: `Destination: ${destinationLabel}`,
    });
  if (rider) markers.push({ id: "rider", kind: "rider", position: rider, label: "Rider's latest location" });
  if (!markers.length)
    return (
      <p className="mt-5 border-t pt-4 text-sm text-muted-foreground">
        A route map appears when verified location coordinates are available for this shipment.
      </p>
    );
  return (
    <div className="mt-5 space-y-2">
      <MapView
        ariaLabel={`Shipment map from ${originLabel} to ${destinationLabel}`}
        markers={markers}
        className="h-64"
      />
      {live ? (
        <p className="text-xs text-muted-foreground">
          Rider location updates while the delivery app is open. It may be delayed if the rider loses connection.
        </p>
      ) : null}
    </div>
  );
}
