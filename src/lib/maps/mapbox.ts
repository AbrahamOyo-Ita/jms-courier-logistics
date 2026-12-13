import type { LngLat, MapHandle, MapMarker, MapOptions, MapProvider, MapRoute } from "./types";

const MARKER_COLOURS: Record<NonNullable<MapMarker["kind"]>, string> = {
  office: "#1B3FA0",
  pickup: "#2E63E6",
  dropoff: "#F2A900",
  rider: "#16A34A",
  default: "#1B3FA0",
};

/** Mapbox GL JS implementation. mapbox-gl (~200 KB gz) is imported lazily. */
export const mapboxProvider: MapProvider = {
  name: "mapbox",
  isConfigured: () => Boolean(process.env.NEXT_PUBLIC_MAPBOX_TOKEN),
  async create(container: HTMLElement, options: MapOptions): Promise<MapHandle> {
    // Stylesheet is imported by components/ui/map-view.tsx.
    const { default: mapboxgl } = await import("mapbox-gl");
    mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

    const map = new mapboxgl.Map({
      container,
      style: process.env.NEXT_PUBLIC_MAPBOX_STYLE ?? "mapbox://styles/mapbox/light-v11",
      center: [options.center.lng, options.center.lat],
      zoom: options.zoom,
      interactive: options.interactive ?? true,
      attributionControl: false,
      cooperativeGestures: true,
    });
    map.getCanvas().setAttribute("aria-label", options.ariaLabel);
    map.getCanvas().setAttribute("role", "img");
    map.addControl(new mapboxgl.AttributionControl({ compact: true }));
    if (options.interactive !== false)
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

    const loaded = new Promise<void>((resolve) => map.once("load", () => resolve()));
    const markers = new Map<string, InstanceType<typeof mapboxgl.Marker>>();

    return {
      setMarkers(list) {
        for (const m of markers.values()) m.remove();
        markers.clear();
        for (const m of list) {
          const marker = new mapboxgl.Marker({ color: MARKER_COLOURS[m.kind ?? "default"] })
            .setLngLat([m.position.lng, m.position.lat])
            .setPopup(new mapboxgl.Popup({ offset: 24 }).setText(m.label))
            .addTo(map);
          marker.getElement().setAttribute("aria-label", m.label);
          markers.set(m.id, marker);
        }
      },
      setRoutes(routes: MapRoute[]) {
        void loaded.then(() => {
          for (const r of routes) {
            const sourceId = `route-${r.id}`;
            const data = {
              type: "Feature" as const,
              properties: {},
              geometry: { type: "LineString" as const, coordinates: r.path.map((p) => [p.lng, p.lat]) },
            };
            const existing = map.getSource(sourceId) as { setData?: (d: unknown) => void } | undefined;
            if (existing?.setData) {
              existing.setData(data);
              continue;
            }
            map.addSource(sourceId, { type: "geojson", data });
            map.addLayer({
              id: sourceId,
              type: "line",
              source: sourceId,
              layout: { "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": r.style === "dashed" ? "#94A0B8" : "#2E63E6",
                "line-width": 3,
                ...(r.style === "dashed" ? { "line-dasharray": [2, 2] } : {}),
              },
            });
          }
        });
      },
      moveMarker(id: string, to: LngLat) {
        markers.get(id)?.setLngLat([to.lng, to.lat]);
      },
      fitTo(points: LngLat[], padding = 48) {
        if (points.length === 0) return;
        const bounds = new mapboxgl.LngLatBounds();
        for (const p of points) bounds.extend([p.lng, p.lat]);
        map.fitBounds(bounds, { padding, maxZoom: 14, duration: 600 });
      },
      destroy() {
        for (const m of markers.values()) m.remove();
        map.remove();
      },
    };
  },
};
