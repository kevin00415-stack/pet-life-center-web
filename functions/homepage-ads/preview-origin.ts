import type { AdsEnv } from './service'

// D-00E approves one branch alias, not an arbitrary configured or request-supplied host.
// Platform metadata remains an independent check; never override CF_PAGES_URL.
export function googlePreviewOrigin(env: AdsEnv) {
  const origin = 'https://homepage-ads-p0-preview.pet-life-center-web.pages.dev'
  const platformUrl = env.CF_PAGES_URL ?? ''
  // Reject whitespace too: JavaScript's $ anchor can match before a final newline.
  const deployment = platformUrl === platformUrl.trim() && /^https:\/\/[a-f0-9]{8}\.pet-life-center-web\.pages\.dev$/.test(platformUrl)
  if (env.ADS_GOOGLE_PREVIEW_ORIGIN !== origin || env.CF_PAGES_BRANCH !== 'homepage-ads-p0-preview'
    || !(platformUrl === origin || deployment)) return null
  return origin
}
