import { parsePlaceRoute } from '../src/public-site/places-contract'

interface RouteContext {
  request: Request
  env: { ASSETS: { fetch(request: Request): Promise<Response> } }
  next(): Promise<Response>
}

// Serve the application shell only for supported detail routes; preserve real 404s elsewhere.
export async function onRequest(context: RouteContext) {
  const url = new URL(context.request.url)
  if (!parsePlaceRoute(url.pathname)) return context.next()
  if (!['GET', 'HEAD'].includes(context.request.method)) return new Response(null, { status: 405 })
  url.pathname = '/index.html'
  url.search = ''
  const response = await context.env.ASSETS.fetch(new Request(url, { method: context.request.method }))
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'no-store')
  return new Response(response.body, { status: response.status, headers })
}
