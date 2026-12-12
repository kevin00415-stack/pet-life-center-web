// Cloudflare-runtime probe for the MOA open-data sources (V1.2.4 P0-01 phase 1).
// DISABLED unless the secret GOV_DIAG_TOKEN is configured; answers 404 otherwise. Intended for preview deployments only.
// Fixed URLs only (no user-supplied target). Response contains numbers/flags/whitelisted codes - never upstream content.
import { governmentSources } from '../../../src/public-site/search-contract'

interface Env { GOV_DIAG_TOKEN?: string }
const PROBE_TIMEOUT_MS = 25000
type Variant = { id: string; init: (base: RequestInit) => RequestInit; note: string }
// Each variant changes exactly one thing relative to the production request in search.ts.
export const variants: Variant[] = [
  { id: 'A_production', note: 'identical to production: Accept json, default UA, redirect manual', init: b => b },
  { id: 'B_redirect_follow', note: 'follow redirects', init: b => ({ ...b, redirect: 'follow' }) },
  { id: 'C_no_accept', note: 'no Accept header', init: b => ({ ...b, headers: {} }) },
  { id: 'D_browser_ua', note: 'browser User-Agent + Accept-Language', init: b => ({ ...b, headers: { Accept: 'application/json,*/*', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36', 'Accept-Language': 'zh-TW,zh;q=0.9' } }) },
  { id: 'E_cf_cache', note: 'Cloudflare edge cache enabled (cacheTtl 3600)', init: b => ({ ...b, cf: { cacheTtl: 3600, cacheEverything: true } } as RequestInit) },
  { id: 'F_identity_encoding', note: 'Accept-Encoding: identity (no compression)', init: b => ({ ...b, headers: { Accept: 'application/json', 'Accept-Encoding': 'identity' } }) },
]
const SAFE_ERR = new Set(['TimeoutError', 'AbortError', 'TypeError', 'RangeError', 'Error'])

async function probe(url: string, v: Variant) {
  const t0 = Date.now(), out: Record<string, number | string | boolean> = { variant: v.id }
  try {
    const res = await fetch(url, v.init({ headers: { Accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) }))
    out.headersMs = Date.now() - t0; out.status = res.status
    out.contentLength = Number(res.headers.get('Content-Length') ?? -1); out.encoded = !!res.headers.get('Content-Encoding')
    out.cfCacheStatus = ['HIT', 'MISS', 'EXPIRED', 'BYPASS', 'DYNAMIC', 'REVALIDATED'].find(x => x === res.headers.get('CF-Cache-Status')) ?? 'none'
    const buf = await res.arrayBuffer(); out.bodyMs = Date.now() - t0; out.bytes = buf.byteLength
    try { const j = JSON.parse(new TextDecoder().decode(buf).replace(/^﻿/, '')); out.jsonRows = Array.isArray(j) ? j.length : -1 } catch { out.jsonRows = -2 }
  } catch (e) {
    const n = e instanceof Error ? e.name : ''; out.error = SAFE_ERR.has(n) ? n : 'Other'; out.failedAfterMs = Date.now() - t0
    out.phase = out.headersMs === undefined ? 'headers' : 'body'
  }
  return out
}

export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const token = context.env.GOV_DIAG_TOKEN
  if (!token || context.request.headers.get('X-Diag-Token') !== token) return new Response('Not found', { status: 404 })
  const cf = (context.request as Request & { cf?: { colo?: string; asn?: number; httpProtocol?: string } }).cf
  const want = new URL(context.request.url).searchParams.get('source')
  const results: unknown[] = []
  for (const [key, source] of Object.entries(governmentSources)) {
    if (!('endpoint' in source) || (want && want !== key)) continue
    const rows = []; for (const v of variants) rows.push(await probe((source as { endpoint: string }).endpoint, v))
    results.push({ source: key, runs: rows })
  }
  return Response.json({ runtime: 'cloudflare-pages-functions', colo: cf?.colo ?? null, probeTimeoutMs: PROBE_TIMEOUT_MS, at: new Date().toISOString(), variants: variants.map(v => ({ id: v.id, note: v.note })), results }, { headers: { 'Cache-Control': 'no-store' } })
}
