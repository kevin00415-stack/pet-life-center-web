import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import W1Website from './W1Website'
import { internalHref, liveLocales } from './routes'
for (const locale of liveLocales) {
 for (const page of ['local','care','features','download'] as const) test(`${locale} ${page}: complete product page and localized links`,()=>{
  const html=renderToStaticMarkup(<W1Website pathname={internalHref(page,locale)}/> )
  expect(html).toContain(`data-product-page="${page}"`)
  expect(html.match(/<h1[ >]/g)).toHaveLength(1)
  expect(html).not.toMatch(/guardian:\/\/|<form|<iframe/)
  expect(html).toContain('product-related')
  for(const [,href] of html.split('<article class="product-page')[1].split('</article>')[0].matchAll(/<a\b[^>]*href="([^"]+)"/g)) if(href.startsWith('/')&&locale==='en-US') expect(href).toMatch(/^\/en-US(?:\/|$)/)
  if(page==='download') { expect(html.match(/disabled=""/g)).toHaveLength(2);expect(html).not.toMatch(/href="[^\"]+\.(apk|ipa)/) }
  if(page==='features') { expect(html.match(/data-feature=/g)).toHaveLength(15); expect(html).toContain('type="search"') }
  if(page==='care') expect(html).toContain(locale==='zh-TW'?'沿用既有毛孩與提醒資料':'uses existing local pets and reminders')
 })
}
