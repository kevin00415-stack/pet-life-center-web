import { afterEach, expect, test, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { PlatformHome } from './PlatformHome'
import { HeroAds, HomepageProducts } from './HomepageAds'
import { defaultAds } from './homepage-ads'
import type { HomepageAd } from './homepage-ads'
import OwnerAds from './OwnerAds'
const active = (index: number, change: Partial<HomepageAd> = {}): HomepageAd => ({...defaultAds[index], title:`TEST ONLY ${index}`, imageUrl:'https://example.test/banner.png', targetUrl:'https://example.test/item', ctaLabel:'TEST ONLY', enabled:true, ...change})
const home = (ads: HomepageAd[]=[],locale:'zh-TW'|'en-US'='zh-TW') => renderToStaticMarkup(<PlatformHome locale={locale} searchEnabled ads={ads}/> )
afterEach(()=>vi.useRealTimers())
test.each(['zh-TW','en-US'] as const)('preserves the fixed brand visual with search after advertisements: %s',locale=>{
 const html=home([],locale)
 expect(html).toContain('homepage-hero-ads')
 expect(html).toContain('data-slot="brand"')
 expect(html).toContain('home-pet-portrait.jpg')
 expect(html).toContain('PET LIFE CENTER')
 expect(html).toContain('href="'+(locale==='en-US'?'/en-US':'')+'/guardian"')
 expect(html.indexOf('platform-hero-visual')).toBeLessThan(html.indexOf('id="search-center"'))
 expect(html.indexOf('id="search-center"')).toBeLessThan(html.indexOf('data-section="guardian"'))
 expect(html.indexOf('data-section="guardian"')).toBeLessThan(html.indexOf('guardian-nori-preview.jpg'))
 expect(html).toContain('aria-haspopup="dialog"')
 expect(html).toContain('href="'+(locale==='en-US'?'/en-US':'')+'/download"')
 expect(html).not.toContain('data-section="homepage-ads"')
 expect(html).not.toContain('ad-empty')
 expect(html).not.toContain('homepage-products')
})
test('existing hero slots render after brand in configured order with CTA and mobile source',()=>{
 const html=home([active(0,{order:2,mobileImageUrl:'https://example.test/mobile.png'}),active(1,{order:1})])
 expect(html.indexOf('data-slot="brand"')).toBeLessThan(html.indexOf('data-slot="hero-3"'))
 expect(html.indexOf('data-slot="hero-3"')).toBeLessThan(html.indexOf('data-slot="hero-2"'))
 expect(html).toContain('srcSet="https://example.test/mobile.png"')
 expect(html).toContain('rel="noopener noreferrer sponsored"')
})
test.each([
 {enabled:false}, {endAt:'2026-10-20T00:00:00Z'}, {startAt:'2026-10-21T00:00:00Z'}, {locale:'en-US' as const}, {imageUrl:''},
])('invalid/inactive banner has no slide or dots: %j',change=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2026-10-20T00:00:00Z'))
 const html=home([active(0,change)])
 expect(html).not.toContain('data-slot="hero-2"')
 expect(html).not.toContain('data-section="homepage-ads"')
 expect(html).not.toContain('ads-dots')
 expect(html).not.toContain('ad-image-placeholder')
})
test('product renders only with valid active content; YouTube remains opt-in',()=>{
 expect(home([active(2)])).toContain('homepage-products')
 expect(home([active(2,{youtubeUrl:'abcdefghijk'})])).toContain('載入 YouTube')
 expect(home([active(2,{youtubeUrl:'abcdefghijk'})])).not.toContain('<iframe')
 expect(home([active(2,{targetUrl:''})])).not.toContain('homepage-products')
 expect(home([active(2,{enabled:false})])).not.toContain('homepage-products')
 expect(renderToStaticMarkup(<HomepageProducts ads={[]}/>)).toBe('')
})
test('owner route stays mounted and Save disabled without authorization',()=>{
 const entry=readFileSync(new URL('./website-main.tsx',import.meta.url),'utf8')
 expect(entry).toContain('<OwnerAds />')
 expect(entry).toContain('owner\\/ads')
 expect(renderToStaticMarkup(<OwnerAds/>)).toMatch(/<button disabled="">Save/)
 const owner=readFileSync(new URL('./OwnerAds.tsx',import.meta.url),'utf8')
 expect(owner).not.toMatch(/localStorage\.(setItem|getItem)/)
 expect(owner).toContain("method === 'GET' ? data.ads")
 expect(owner).toContain('setSaved(data.ads)')
})

test.each(['zh-TW','en-US'] as const)('brand remains outside the second-section advertising carousel before services: %s',locale=>{
 const rows=[active(0,{locale}),active(1,{locale})]
 const before=JSON.stringify(rows)
 const html=home(rows,locale)
 const brand=html.indexOf('data-slot="brand"')
 const advertising=html.indexOf('data-section="homepage-ads"')
 const track=html.indexOf('id="homepage-hero-ads-track"')
 expect(brand).toBeGreaterThan(-1)
 expect(advertising).toBeGreaterThan(brand)
 expect(track).toBeGreaterThan(advertising)
 expect(html.indexOf('data-slot="hero-2"')).toBeGreaterThan(track)
 expect(html.indexOf('data-slot="hero-3"')).toBeLessThan(html.indexOf('id="search-center"'))
 expect(html.match(/data-slot="brand"/g)).toHaveLength(1)
 expect(html.match(/class="ads-slide"/g)).toHaveLength(2)
 expect(html).toContain(locale==='en-US'?'Homepage advertisements':'首頁廣告')
 expect(html).toContain(locale==='en-US'?'Next advertisement':'下一則廣告')
 expect(JSON.stringify(rows)).toBe(before)
})
test('a single banner renders below the brand without duplicate brand navigation',()=>{
 const html=home([active(0)])
 expect(html).toContain('data-section="homepage-ads"')
 expect(html.match(/class="ads-slide"/g)).toHaveLength(1)
 expect(html).not.toContain('ads-nav')
 expect(html).not.toContain('ads-dots')
})
test('product slots never enter the banner carousel or create an empty advertising section',()=>{
 const html=renderToStaticMarkup(<HeroAds brand={<section data-section="hero">Fixed brand</section>} ads={[active(2)]}/> )
 expect(html).toContain('Fixed brand')
 expect(html).not.toContain('data-section="homepage-ads"')
 expect(html).not.toContain('homepage-hero-ads-track')
})

test.each(['zh-TW','en-US'] as const)('home exposes the test App entry with the correct label: %s',locale=>{
 const html=home([],locale)
 expect(html.match(/href="https:\/\/kevin00415-stack\.github\.io\/home"/g)).toHaveLength(1)
 expect(html).toContain(locale==='zh-TW'?'開啟 App（測試版）':'Open App (test version)')
})
