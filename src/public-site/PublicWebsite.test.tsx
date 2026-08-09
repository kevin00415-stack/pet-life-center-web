import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, test } from 'vitest'
import { setLocale } from '../i18n/translations'
import { publicSiteContent } from './content'
import {
  alternatePublicSiteLocale,
  detectPublicSiteLocale,
  parsePublicSiteLocale,
  publicSiteLocales,
  resolvePublicSiteLocale,
} from './locale'
import PublicWebsite from './PublicWebsite'

describe('PublicWebsite locale contract', () => {
  afterEach(() => setLocale('zh-TW'))

  test('contains exactly the two supported Public Website locales', () => {
    expect(publicSiteLocales).toEqual(['zh-TW', 'en-US'])
    expect(Object.keys(publicSiteContent).sort()).toEqual(['en-US', 'zh-TW'])
  })

  test('renders truthful launch sections in Traditional Chinese', () => {
    const html = renderToStaticMarkup(<PublicWebsite initialLocale="zh-TW" />)
    expect(html).toContain('Guardian Today')
    expect(html).toContain('Case Journey')
    expect(html).toContain('不會自動上傳')
    expect(html).not.toContain('cloud sync')
  })

  test('renders the English public beta foundation', () => {
    const html = renderToStaticMarkup(<PublicWebsite initialLocale="en-US" />)
    expect(html).toContain('Turn everyday care into the story of a lifetime.')
    expect(html).toContain('does not diagnose or recommend treatment')
    expect(html).toContain('Privacy first')
  })

  test('does not expose unsupported App locales as Website locales', () => {
    expect(parsePublicSiteLocale('ja-JP')).toBeNull()
    expect(parsePublicSiteLocale('ko-KR')).toBeNull()
    expect(detectPublicSiteLocale(['ja-JP', 'en-GB'])).toBe('en-US')
    expect(detectPublicSiteLocale(['ko-KR'])).toBe('zh-TW')
    expect(alternatePublicSiteLocale('zh-TW')).toBe('en-US')
    expect(alternatePublicSiteLocale('en-US')).toBe('zh-TW')
  })

  test('does not let a stored App locale influence Website locale resolution', () => {
    const storage = {
      getItem: (key: string) => key === 'maohai-app-locale' ? 'en-US' : null,
    }
    expect(resolvePublicSiteLocale({ languages: ['zh-TW'], storage })).toBe('zh-TW')
  })

  test('gives an explicit Website selection priority over browser detection', () => {
    const storage = {
      getItem: (key: string) => key === 'maohai-public-site-locale' ? 'en-US' : 'zh-TW',
    }
    expect(resolvePublicSiteLocale({ languages: ['zh-TW'], storage })).toBe('en-US')
  })

  test('keeps App locale changes isolated from explicitly selected Website content', () => {
    setLocale('ko-KR')
    const html = renderToStaticMarkup(<PublicWebsite initialLocale="en-US" />)
    expect(html).toContain('Turn everyday care into the story of a lifetime.')
    expect(html).not.toContain('한국어')
  })
})
