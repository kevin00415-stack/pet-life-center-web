import { describe, expect, test } from 'vitest'
// @ts-expect-error plain .mjs module shared with the offline CLI
import { parseCsv, checkFriendlyRow, verifyFriendlyShops, FRIENDLY_SOURCES, FRIENDLY_LICENSE } from '../../scripts/lib/friendly-shops.mjs'

const T = FRIENDLY_SOURCES.tainan.fields, C = FRIENDLY_SOURCES.chiayi.fields
const tn = (over: Record<string, string> = {}) => ({ [T.name]: '毛孩咖啡', [T.type]: '餐飲', [T.phone]: '06-1234567', [T.address]: '臺南市中西區民族路1號', [T.lng]: '120.2', [T.lat]: '22.99', ...over })
const cy = (over: Record<string, string> = {}) => ({ [C.name]: '嘉義寵物旅館', [C.type]: '旅宿', [C.phone]: '05-2222222', [C.address]: '嘉義市西區中山路1號', [C.lng]: '120.44', [C.lat]: '23.48', ...over })

describe('friendly shop open data verification (offline, pure)', () => {
  test('sources are the two data.gov.tw datasets under the government open data licence', () => {
    expect(FRIENDLY_SOURCES.tainan.datasetUrl).toBe('https://data.gov.tw/dataset/170207'); expect(FRIENDLY_SOURCES.chiayi.datasetUrl).toBe('https://data.gov.tw/dataset/162714'); expect(FRIENDLY_LICENSE).toContain('政府資料開放授權條款')
  })
  test('a valid row is accepted with government coordinates and a stable id', () => {
    const a = checkFriendlyRow(tn(), 'tainan'), b = checkFriendlyRow(tn(), 'tainan')
    expect(a.ok).toBe(true); expect(a.record.gpsSource).toBe('government'); expect(a.record.gps).toEqual({ lat: 22.99, lng: 120.2 }); expect(a.record.id).toBe(b.record.id)
    expect(checkFriendlyRow(cy(), 'chiayi').ok).toBe(true)
  })
  test.each([
    ['missing name', tn({ [T.name]: '' }), 'missing_name'], ['missing address', tn({ [T.address]: '' }), 'missing_address'],
    ['empty coordinate', tn({ [T.lat]: '' }), 'coord_missing'], ['text coordinate', tn({ [T.lng]: '約120' }), 'coord_not_number'],
    ['zero coordinate', tn({ [T.lat]: '0', [T.lng]: '0' }), 'coord_zero'], ['swapped lat/lng is rejected, never repaired', tn({ [T.lat]: '120.2', [T.lng]: '22.99' }), 'coord_swapped'],
    ['outside Taiwan', tn({ [T.lat]: '35.6', [T.lng]: '139.7' }), 'coord_outside_taiwan'], ['Taiwan but outside Tainan', tn({ [T.lat]: '25.03', [T.lng]: '121.56' }), 'coord_outside_city'],
    ['address of another city', tn({ [T.address]: '高雄市前金區1號' }), 'address_city_mismatch'], ['markup in phone', tn({ [T.phone]: '<script>' }), 'phone_unsafe'],
  ])('rejects %s', (_label, row, reason) => { const r = checkFriendlyRow(row, 'tainan'); expect(r.ok).toBe(false); expect(r.reason).toBe(reason) })
  test('Chiayi box rejects a Tainan point', () => { expect(checkFriendlyRow(cy({ [C.lat]: '22.99', [C.lng]: '120.2' }), 'chiayi').reason).toBe('coord_outside_city') })
  test('duplicates: same normalized name+address, or same name within 30 m; different places stay', () => {
    const rows = [tn(), tn({ [T.name]: ' 毛孩咖啡 ', [T.address]: '台南市中西區民族路1號' }), tn({ [T.address]: '臺南市中西區民族路2號', [T.lat]: '22.99010' }), tn({ [T.name]: '另一家', [T.lat]: '22.995' })]
    const r = verifyFriendlyShops(rows, 'tainan')
    expect(r.stats).toMatchObject({ rawRows: 4, accepted: 2, duplicates: 2, rejected: 0 }); expect(r.accepted.map((x: { name: string }) => x.name)).toEqual(['毛孩咖啡', '另一家'])
  })
  test('statistics count every rejection reason; nothing is silently dropped', () => {
    const r = verifyFriendlyShops([tn(), tn({ [T.lat]: '' }), tn({ [T.lat]: '0', [T.lng]: '0', [T.name]: 'x' })], 'tainan')
    expect(r.stats.rawRows).toBe(r.stats.accepted + r.stats.rejected + r.stats.duplicates); expect(r.stats.rejectionReasons).toEqual({ coord_missing: 1, coord_zero: 1 })
  })
  test('CSV parser handles BOM, quotes, commas, doubled quotes and CRLF', () => {
    const rows = parseCsv('﻿店家名稱,地址,經度,緯度\r\n"A, B","嘉義市""西區""1號",120.44,23.48\r\n')
    expect(rows).toEqual([{ 店家名稱: 'A, B', 地址: '嘉義市"西區"1號', 經度: '120.44', 緯度: '23.48' }])
  })
  test('no network or file-system API in the verification library', async () => {
    const { readFileSync } = await import('node:fs'); const src = readFileSync('scripts/lib/friendly-shops.mjs', 'utf8')
    expect(src).not.toMatch(/fetch\(|XMLHttpRequest|node:http|node:fs|writeFile/)
  })
})
