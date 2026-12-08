import { describe, expect, test, vi } from 'vitest'
import { onRequest } from '../../functions/_middleware'

describe('detail HTTP route', () => {
  test('serves the shell for valid supported locale detail routes', async () => {
    for (const prefix of ['', '/zh-TW', '/en-US']) {
      const asset = vi.fn(async (request: Request) => {
        expect(new URL(request.url).pathname).toBe('/index.html')
        expect(new URL(request.url).search).toBe('')
        return new Response('<html>shell</html>', { headers: { 'Content-Type': 'text/html' } })
      })
      const response = await onRequest({ request: new Request('https://example.test' + prefix + '/places/ChIJ_TEST_PLACE?category=park'), env: { ASSETS: { fetch: asset } }, next: async () => new Response(null, { status: 404 }) })
      expect(response.status).toBe(200)
      expect(response.headers.get('Cache-Control')).toBe('no-store')
      expect(await response.text()).toContain('shell')
    }
  })
  test('unknown, invalid, unsupported locale and nested routes retain 404', async () => {
    for (const path of ['/places/x', '/ja-JP/places/ChIJ_TEST_PLACE', '/places/ChIJ_TEST_PLACE/extra', '/missing']) {
      const asset = vi.fn()
      const response = await onRequest({ request: new Request('https://example.test' + path), env: { ASSETS: { fetch: asset } }, next: async () => new Response(null, { status: 404 }) })
      expect(response.status).toBe(404)
      expect(asset).not.toHaveBeenCalled()
    }
  })
})
