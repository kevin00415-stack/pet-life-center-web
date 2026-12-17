import type { Layer } from 'leaflet'

export type MaplibreGLLayer = Layer & { getMaplibreMap(): { on(event: string, handler: () => void): void } }
export type MaplibreGLFactory = (options: object) => MaplibreGLLayer

/**
 * The @maplibre/maplibre-gl-leaflet plugin attaches `maplibreGL` to the Leaflet object it imports (the CommonJS default / `window.L`),
 * NOT to the ES namespace returned by `await import('leaflet')`. In the production bundle those are different objects (V135-F01),
 * so the factory is looked up on every place the plugin may have registered it.
 */
export function resolveMaplibreFactory(leafletNamespace: unknown, globalScope: unknown = typeof window === 'undefined' ? undefined : window): MaplibreGLFactory | null {
  const candidates = [leafletNamespace, (leafletNamespace as { default?: unknown } | null)?.default, (globalScope as { L?: unknown } | undefined)?.L]
  for (const candidate of candidates) {
    const factory = (candidate as { maplibreGL?: unknown } | null | undefined)?.maplibreGL
    if (typeof factory === 'function') return factory as MaplibreGLFactory
  }
  return null
}
