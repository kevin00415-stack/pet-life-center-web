import { describe, expect, test } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { BusinessHours, parseBusinessHours } from './BusinessHours'

describe('place detail business hours', () => {
  test('maps days by name in Monday to Sunday order, never source position', () => {
    const result = parseBusinessHours('星期日：休息 · 星期一：24 小時營業 · 星期三：09:00–12:00, 14:00–21:00', 'zh-TW')
    expect(result.days).toEqual([['24 小時'], ['未提供'], ['09:00–12:00', '14:00–21:00'], ['未提供'], ['未提供'], ['未提供'], ['公休']])
  })
  test.each(['公休', '休息', '休息日', '不營業', 'Closed'])('formats an explicit closed day: %s', value => {
    expect(parseBusinessHours(`Monday: ${value}`, 'zh-TW').days[0]).toEqual(['公休'])
  })
  test.each(['24 小時營業', '24 小時', 'Open 24 hours', '24 hours'])('formats only explicit 24 hour claims: %s', value => {
    expect(parseBusinessHours(`週一：${value}`, 'zh-TW').days[0]).toEqual(['24 小時'])
  })
  test('keeps overnight and unusual text without interpreting times', () => {
    const result = parseBusinessHours('Tuesday: 10:00 PM–2:00 AM · Wednesday: 請先預約', 'en-US')
    expect(result.days.slice(1,3)).toEqual([['10:00 PM–2:00 AM'], ['Not provided']])
    expect(result.notes[2]).toEqual(['請先預約'])
  })
  test('preserves unrecognized source text rather than silently dropping it', () => {
    expect(parseBusinessHours('星期一 09:00–18:00', 'zh-TW').unparsed).toEqual(['星期一 09:00–18:00'])
    expect(parseBusinessHours('星期一：09:00–18:00 · 假日另行公告', 'zh-TW').unparsed).toEqual(['假日另行公告'])
  })
  test('preserves duplicate day values, blank and missing days stay unknown', () => {
    const result = parseBusinessHours('Monday: 09:00–12:00 · Monday: 14:00–18:00 · Tuesday:', 'en-US')
    expect(result.days[0]).toEqual(['09:00–12:00', '14:00–18:00'])
    expect(result.days[1]).toEqual(['Not provided'])
  })
  test('does not infer 24-hour, closed or holiday schedules from missing or ambiguous data', () => {
    const missing = parseBusinessHours(undefined, 'zh-TW')
    expect(missing.days).toEqual(Array.from({ length: 7 }, () => ['未提供']))
    expect(missing.notes).toEqual(Array.from({ length: 7 }, () => []))
    const result = parseBusinessHours('Monday: 00:00–00:00 · Tuesday: 國定假日公休', 'zh-TW')
    expect(result.days[0]).toEqual(['00:00–00:00'])
    expect(result.days[1]).toEqual(['未提供'])
    expect(result.notes[1]).toEqual(['國定假日公休'])
  })
  test('keeps source-supplied holiday qualifications separate from regular hours', () => {
    const result = parseBusinessHours('Monday: Open 24 hours (Public holiday hours may differ) · 星期二：09:00–18:00，國定假日依公告', 'en-US')
    expect(result.days[0]).toEqual(['24 hours'])
    expect(result.notes[0]).toEqual(['Public holiday hours may differ'])
    expect(result.days[1]).toEqual(['09:00–18:00'])
    expect(result.notes[1]).toEqual(['國定假日依公告'])
    expect(result.notes[2]).toEqual([])
  })
  test('keeps commas within a source note instead of breaking the hours', () => {
    const result = parseBusinessHours('Monday: 09:00–18:00 (By appointment, public holiday hours may differ)', 'en-US')
    expect(result.days[0]).toEqual(['09:00–18:00'])
    expect(result.notes[0]).toEqual(['By appointment, public holiday hours may differ'])
  })
  test('renders one seven-column table: weekdays, hours, then source notes at every viewport', () => {
    const html = renderToStaticMarkup(<BusinessHours value="星期一：24 小時營業（國定假日依公告）" locale="zh-TW"/>)
    expect(html.match(/scope="col"/g)).toHaveLength(7)
    expect(html).toContain('<thead><tr>')
    expect(html).toContain('<tbody><tr aria-label="營業時間">')
    expect(html.match(/<tr\b/g)).toHaveLength(3)
    expect(html.match(/<td>/g)).toHaveLength(7)
    expect(html.match(/<td\b/g)).toHaveLength(14)
    expect(html).toContain('aria-label="週一 備註"')
    expect(html.indexOf('24 小時')).toBeLessThan(html.indexOf('國定假日依公告'))
    expect(html.indexOf('週一')).toBeLessThan(html.indexOf('週日'))
    expect(html).not.toContain('24 小時營業')
    expect(html).not.toContain('<dl')
    expect(html).toContain('role="region"')
    expect(html).toContain('tabindex="0"')
  })
  test('preserves English headings and unrecognized source text', () => {
    const html = renderToStaticMarkup(<BusinessHours value="Sunday: Closed · Holiday schedule not provided by source" locale="en-US"/>)
    expect(html.indexOf('Monday')).toBeLessThan(html.indexOf('Sunday'))
    expect(html).toContain('Closed')
    expect(html).toContain('aria-label="Monday Notes"')
    expect(html).toContain('Source text: Holiday schedule not provided by source')
    expect(html).not.toContain('公休')
  })
  test('keeps the seven columns horizontally scrollable instead of hiding or stacking them on mobile', () => {
    const css = readFileSync(new URL('./business-hours.css', import.meta.url), 'utf8')
    expect(css).toContain('overflow-x: auto')
    expect(css).toContain('min-width: 42rem')
    expect(css).toContain('table-layout: fixed')
    expect(css).toContain('overflow-wrap: anywhere')
    expect(css).not.toContain('display: none')
    expect(css).not.toContain('business-hours__mobile')
  })
})
