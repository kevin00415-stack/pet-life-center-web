import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import W1Website from './W1Website'
import { liveLocales, internalHref } from './routes'

describe('W2 truthful reference implementation', () => {
  for (const locale of liveLocales) {
    test(`${locale}: home has the four W2 sections without unavailable actions`, () => {
      const html = renderToStaticMarkup(<W1Website pathname={internalHref('guardian', locale)} />)
      for (const section of ['hero', 'services', 'why', 'download']) expect(html).toContain(`data-section="${section}"`)
      expect(html.match(/class="w2-value-card"/g)).toHaveLength(4)
      expect(html).not.toMatch(/預約照護服務|體驗 AI 服務|<iframe/)
      expect(html.match(/<button class="w2-button" disabled=""/g)).toHaveLength(2)
      expect(html).toContain(internalHref('download', locale))
      expect(html).toContain(internalHref('services', locale))
      expect(html).toContain(locale === 'zh-TW' ? '規劃中・尚未開放' : 'Planned / not available')
      expect(html).toContain(locale === 'zh-TW' ? '守望天使' : 'Guardian Care')
    })
  }
  test('website imagery uses the supplied local reference and never external image URLs', () => {
    const html = renderToStaticMarkup(<W1Website pathname="/guardian" />)
    const sources = [...html.matchAll(/<img\b[^>]*src="([^"]+)"/g)].map(match => match[1])
    expect(sources.length).toBeGreaterThan(5)
    for (const source of sources) {
      expect(source).not.toMatch(/^https?:/)
      expect(source).toMatch(/guardian-w2-reference|guardian-paw\.svg|guardian-os-poster\.webp|google-maps-attribution/)
    }
  })
})
