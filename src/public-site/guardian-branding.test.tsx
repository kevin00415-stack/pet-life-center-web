import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import W1Website from './W1Website'
for (const prefix of ['', '/en-US']) {
 test(prefix + ': product identity keeps parent brand and truthful download state', () => {
  const home = renderToStaticMarkup(<W1Website pathname={prefix + '/'} />)
  const parent = home.match(/<a class="w2-brand"[^>]*>(.*?)<\/a>/)?.[1]
  expect(parent).toContain('w2-image--logo')
  expect(parent).not.toContain('data-guardian-logo')
  const section = home.slice(home.indexOf('data-section="guardian"'))
  expect(section).toContain('data-guardian-logo')
  expect(home.slice(0, home.indexOf('data-section="guardian"'))).not.toContain('data-guardian-logo')
  const guardian = renderToStaticMarkup(<W1Website pathname={prefix + '/guardian'} />)
  expect(guardian.match(/data-guardian-logo="true"/g)).toHaveLength(2)
  const download = renderToStaticMarkup(<W1Website pathname={prefix + '/download'} />)
  for (const page of [guardian, download]) {
   expect(page.match(/<button class="w2-button" disabled=""/g)).toHaveLength(2)
   expect(page).not.toMatch(/href="https:\/\/(?:play.google.com|apps.apple.com)/)
  }
 })
}
