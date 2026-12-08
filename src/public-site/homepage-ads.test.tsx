import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { adStatus, defaultAds, parseAd, publicAds, youtubeId } from './homepage-ads'
import { AdCard } from './HomepageAds'

describe('homepage ads contract', () => {
  it.each(['javascript:alert(1)', 'data:text/html,x', '//evil.test', 'https://youtube.com.evil.test/watch?v=abcdefghijk'])('rejects unsafe YouTube %s', value => expect(youtubeId(value)).toBeNull())
  it.each(['https://www.youtube.com/watch?v=abcdefghijk', 'https://youtu.be/abcdefghijk', 'https://youtube.com/shorts/abcdefghijk', 'abcdefghijk'])('parses YouTube %s', value => expect(youtubeId(value)).toBe('abcdefghijk'))
  it('defaults disabled, protects brand and validates URLs/windows', () => {
    expect(defaultAds.every(ad => !ad.enabled)).toBe(true)
    expect(() => parseAd({ ...defaultAds[0], id: 'brand' })).toThrow()
    expect(() => parseAd({ ...defaultAds[0], targetUrl: 'javascript:alert(1)' })).toThrow()
    expect(() => parseAd({ ...defaultAds[0], startAt: '2026-02-01T00:00:00Z', endAt: '2026-01-01T00:00:00Z' })).toThrow()
  })
  it('selects only active locale ads and sorts with stable IDs', () => {
    const now = Date.parse('2026-10-12T00:00:00Z')
    const active = { ...defaultAds[0], title: '合成測試', enabled: true, imageUrl: 'https://example.com/banner.png', targetUrl: 'https://example.com/product', ctaLabel: '查看', startAt: '2026-10-11T00:00:00Z', endAt: '2026-10-13T00:00:00Z' }
    expect(adStatus(active, now)).toBe('Active')
    expect(adStatus({ ...active, startAt: '2026-10-13T00:00:00Z', endAt: '' }, now)).toBe('Scheduled')
    expect(adStatus({ ...active, endAt: '2026-10-12T00:00:00Z' }, now)).toBe('Expired')
    expect(adStatus(defaultAds[0], now)).toBe('Draft')
    expect(adStatus({ ...active, enabled: false }, now)).toBe('Disabled')
    expect(publicAds([active, { ...active, id: 'hero-3', slot: 'hero-3', order: 0 }, { ...active, locale: 'en-US' }, defaultAds[2]], 'zh-TW', now).map(ad => ad.id)).toEqual(['hero-3', 'hero-2'])
  })
  it('does not load iframe before an explicit click or invent links', () => {
    const html = renderToStaticMarkup(<AdCard ad={defaultAds[2]} />)
    expect(html).not.toContain('影片即將上線')
    expect(html).not.toContain('ad-video')
    expect(html).not.toContain('<iframe')
    expect(html).not.toContain('href=')
    expect(renderToStaticMarkup(<AdCard ad={{ ...defaultAds[2], youtubeUrl: 'abcdefghijk' }}/>)).not.toContain('<iframe')
  })
})
