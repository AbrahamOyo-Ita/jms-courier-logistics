/**
 * Map abstraction (A4): Mapbox today, Google Maps possible later.
 * Components talk to `MapProvider`/`MapHandle` only, never to mapbox-gl directly.
 */

export type LngLat = { lng: number; lat: number };

export type MapMarker = {
  id: string;
  position: LngLat;
  label: string;
  kind?: "office" | "pickup" | "dropoff" | "rider" | "default";
};

export type MapRoute = {
  id: string;
  path: LngLat[];
  style?: "solid" | "dashed";
};

export type MapOptions = {
  center: LngLat;
  zoom: number;
  /** Disable pan/zoom gestures (static previews in cards). */
  interactive?: boolean;
  /** Accessible description of what the map shows. */
  ariaLabel: string;
};

export interface MapHandle {
  setMarkers(markers: MapMarker[]): void;
  setRoutes(routes: MapRoute[]): void;
  /** Animate a single marker (live rider position). */
  moveMarker(id: string, to: LngLat): void;
  fitTo(points: LngLat[], padding?: number): void;
  destroy(): void;
}

export interface MapProvider {
  readonly name: "mapbox" | "google";
  /** False when credentials are missing; callers render a fallback. */
  isConfigured(): boolean;
  create(container: HTMLElement, options: MapOptions): Promise<MapHandle>;
}

export type AddressSuggestion = {
  id: string;
  label: string;
  /** Second line: city, state, country. */
  context: string;
  position?: LngLat;
};

/** Address autocomplete (Mapbox Search / Google Places). Implemented in Phase 3. */
export interface AddressSearchProvider {
  suggest(
    query: string,
    opts: { country?: string; proximity?: LngLat; sessionToken: string },
  ): Promise<AddressSuggestion[]>;
}

/** Geographic centre of Nigeria, used as a neutral default map centre (JMS is not positioned around one city). */
export const DEFAULT_MAP_CENTER: LngLat = { lng: 8.6753, lat: 9.082 };
