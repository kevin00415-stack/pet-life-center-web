// V1.3.5-2: verification of the Tainan / Chiayi "pet-friendly shop" open data BEFORE it may become a search category.
// Pure (no network, no file system): the CLI and the tests pass rows in. Nothing here corrects, guesses or invents a coordinate.
import { createHash } from 'node:crypto'

export const FRIENDLY_LICENSE = '政府資料開放授權條款-第1版'
export const FRIENDLY_SOURCES = {
  tainan: {
    datasetUrl: 'https://data.gov.tw/dataset/170207', publisher: '臺南市政府農業局', cityPattern: /[臺台]南/,
    bbox: { south: 22.85, north: 23.5, west: 120.0, east: 120.65 },
    fields: { name: '營業場所名稱', type: '營業類型', phone: '電話', address: '地址', lng: '經度', lat: '緯度' },
  },
  chiayi: {
    datasetUrl: 'https://data.gov.tw/dataset/162714', publisher: '嘉義市政府', cityPattern: /嘉義/,
    bbox: { south: 23.4, north: 23.55, west: 120.37, east: 120.52 },
    fields: { name: '店家名稱', type: '類別', phone: '電話', address: '地址', lng: '經度', lat: '緯度' },
  },
}
export const TAIWAN_BBOX = { south: 21.5, north: 26.6, west: 118.0, east: 123.0 }
const SAME_PLACE_METERS = 30

/** Minimal RFC 4180 CSV parser (quotes, doubled quotes, CRLF, BOM). Returns objects keyed by the header row. */
export function parseCsv(text) {
  const src = text.replace(/^﻿/, ''); const rows = []; let row = [], cell = '', quoted = false
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) { if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++ } else quoted = false } else cell += ch }
    else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && src[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((c) => c !== '')) rows.push(row); row = [] }
    else cell += ch
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some((c) => c !== '')) rows.push(row) }
  if (!rows.length) return []
  const header = rows[0].map((h) => h.trim())
  return rows.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])))
}

const normalize = (value) => String(value ?? '').normalize('NFKC').replace(/臺/g, '台').replace(/[\s\-－—_、，,。.()（）]/g, '').toLowerCase()
const toNumber = (value) => { if (typeof value === 'number') return value; if (typeof value !== 'string' || value.trim() === '') return NaN; return Number(value.trim()) }
const inBox = (lat, lng, box) => lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east
function meters(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

/** Classifies ONE raw row. Returns { ok:true, record } or { ok:false, reason }. Never repairs data (a swapped lat/lng is rejected, not swapped). */
export function checkFriendlyRow(raw, sourceKey) {
  const source = FRIENDLY_SOURCES[sourceKey], f = source.fields
  const name = String(raw[f.name] ?? '').trim(), address = String(raw[f.address] ?? '').trim()
  if (!name || name.length > 120) return { ok: false, reason: 'missing_name' }
  if (!address || address.length > 300) return { ok: false, reason: 'missing_address' }
  if (!source.cityPattern.test(address)) return { ok: false, reason: 'address_city_mismatch' }
  const lat = toNumber(raw[f.lat]), lng = toNumber(raw[f.lng])
  if (raw[f.lat] === undefined || raw[f.lng] === undefined || String(raw[f.lat]).trim() === '' || String(raw[f.lng]).trim() === '') return { ok: false, reason: 'coord_missing' }
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { ok: false, reason: 'coord_not_number' }
  if (lat === 0 || lng === 0) return { ok: false, reason: 'coord_zero' }
  if (inBox(lng, lat, TAIWAN_BBOX) && !inBox(lat, lng, TAIWAN_BBOX)) return { ok: false, reason: 'coord_swapped' }
  if (!inBox(lat, lng, TAIWAN_BBOX)) return { ok: false, reason: 'coord_outside_taiwan' }
  if (!inBox(lat, lng, source.bbox)) return { ok: false, reason: 'coord_outside_city' }
  const phone = String(raw[f.phone] ?? '').trim()
  if (/[<>\u0000-\u001f]/.test(phone) || phone.length > 120) return { ok: false, reason: 'phone_unsafe' }
  const key = createHash('sha256').update(`${sourceKey}|${normalize(name)}|${normalize(address)}`).digest('hex').slice(0, 20)
  return { ok: true, record: { id: `friendly-${sourceKey}:${key}`, sourceKey, name, address, phone, type: String(raw[f.type] ?? '').trim(), gps: { lat, lng }, gpsSource: 'government', sourceUrl: source.datasetUrl, license: FRIENDLY_LICENSE }, normalized: { name: normalize(name), address: normalize(address) } }
}

/** Verifies a whole dataset: row checks, then duplicate removal (same normalized name+address, or same name within 30 m). */
export function verifyFriendlyShops(rows, sourceKey) {
  const accepted = [], rejected = [], duplicates = [], reasons = {}
  const seenKey = new Map()
  rows.forEach((raw, index) => {
    const result = checkFriendlyRow(raw, sourceKey)
    if (!result.ok) { rejected.push({ index, reason: result.reason }); reasons[result.reason] = (reasons[result.reason] ?? 0) + 1; return }
    const { record, normalized } = result
    const exact = `${normalized.name}|${normalized.address}`
    const near = accepted.find((a) => a._n.name === normalized.name && meters(a.gps, record.gps) <= SAME_PLACE_METERS)
    if (seenKey.has(exact) || near) { duplicates.push({ index, duplicateOf: seenKey.get(exact) ?? near.id }); return }
    seenKey.set(exact, record.id); accepted.push({ ...record, _n: normalized })
  })
  return {
    sourceKey, datasetUrl: FRIENDLY_SOURCES[sourceKey].datasetUrl, license: FRIENDLY_LICENSE,
    stats: { rawRows: rows.length, accepted: accepted.length, rejected: rejected.length, duplicates: duplicates.length, rejectionReasons: reasons },
    accepted: accepted.map(({ _n, ...rest }) => rest), rejected, duplicates,
  }
}
