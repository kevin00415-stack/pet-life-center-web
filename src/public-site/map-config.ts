/**
 * Map module configuration (V1.3). DECISION GATE — see docs/MAP_MODULE_EVALUATION.md.
 *
 * `MAP_BASEMAP` is intentionally `null`: no third-party tile server is contacted until the owner approves a
 * provider (licence, attribution, availability and cost reviewed). No Google Maps / paid API is ever used here.
 * With `null` the map renders markers on a neutral brand canvas and says so; navigation uses the free deep links.
 */
export interface Basemap { tileUrl: string; attribution: string; maxZoom: number }
export const MAP_BASEMAP: Basemap | null = null
/** Never plot an unbounded result set: the list is paged by 50, the map caps markers to keep this a lookup, not a data feed. */
export const MAX_MAP_MARKERS = 300
/** Taiwan incl. Penghu, Kinmen and Matsu. Coordinates outside are treated as unusable, never plotted. */
export const TAIWAN_BOUNDS = { south: 21.5, north: 26.6, west: 118.0, east: 123.0 }
export const TAIWAN_VIEW = { lat: 23.7, lng: 120.95, zoom: 7 }
