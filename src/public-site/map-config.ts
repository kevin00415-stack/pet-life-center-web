/**
 * Map module configuration (V1.3). DECISION GATE — see docs/MAP_MODULE_EVALUATION.md.
 *
 * `MAP_BASEMAP` is intentionally `null`: no third-party tile server is contacted until the owner approves a
 * provider (licence, attribution, availability and cost reviewed). No Google Maps / paid API is ever used here.
 * With `null` the map renders markers on a neutral brand canvas and says so; navigation uses the free deep links.
 */
export interface RasterBasemap { kind: 'raster'; tileUrl: string; attribution: string; maxZoom: number }
/** Vector basemap rendered with MapLibre inside Leaflet. OpenFreeMap public instance: free, no key, no registration (verify terms before launch). */
export interface VectorBasemap { kind: 'vector'; styleUrl: string; attribution: string; maxZoom: number }
export type Basemap = RasterBasemap | VectorBasemap
export const OPENFREEMAP: VectorBasemap = { kind: 'vector', styleUrl: 'https://tiles.openfreemap.org/styles/liberty', attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> © <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>', maxZoom: 18 }
/** V1.3.2: basemap follows the SEARCHED COUNTRY, never the UI language (an English-speaking visitor searching Taiwan gets the Taiwan basemap). */
/** Gate: flip to true only after NLSC's written confirmation (docs/NLSC_INQUIRY_DRAFT.md). Until then no tile server is contacted. */
export const NLSC_APPROVED = false
export const BASEMAPS: Readonly<Record<string, Basemap>> = {
  // 內政部國土測繪中心 臺灣通用電子地圖 (open-data layer, WMTS EPSG:3857, tiles to level 15). Layer id/URL to be re-verified from a networked browser.
  TW: { kind: 'raster', tileUrl: 'https://wmts.nlsc.gov.tw/wmts/EMAP6_OPENDATA/default/GoogleMapsCompatible/{z}/{y}/{x}', attribution: '底圖：內政部國土測繪中心 臺灣通用電子地圖 · Basemap: NLSC Taiwan e-Map', maxZoom: 15 },
  // International (OpenFreeMap, vector) is a reserved extension point: no package is installed in this phase, so no entry yet.
}
/** V1.3.5: Taiwan and international share OpenFreeMap by default. The NLSC raster layer is used for Taiwan only after written approval (NLSC_APPROVED). */
export function basemapFor(countryCode: string, approved: boolean = NLSC_APPROVED): Basemap {
  return (approved ? BASEMAPS[countryCode.toUpperCase()] : undefined) ?? OPENFREEMAP
}
/** Initial view when the user has not shared a location. */
export const USER_LOCATION_ZOOM = 14
/** Consecutive tile errors after which the basemap is dropped and the notice shown (markers, list and navigation stay). */
export const TILE_ERROR_LIMIT = 6
/** Never plot an unbounded result set: the list is paged by 50, the map caps markers to keep this a lookup, not a data feed. */
export const MAX_MAP_MARKERS = 300
/** Taiwan incl. Penghu, Kinmen and Matsu. Coordinates outside are treated as unusable, never plotted. */
export const TAIWAN_BOUNDS = { south: 21.5, north: 26.6, west: 118.0, east: 123.0 }
export const TAIWAN_VIEW = { lat: 23.7, lng: 120.95, zoom: 7 }
