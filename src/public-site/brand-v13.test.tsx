import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

const dir = 'src/public-site'
const css = (name: string) => readFileSync(`${dir}/${name}`, 'utf8')
const allCss = readdirSync(dir).filter(f => f.endsWith('.css'))
const lum = (hex: string) => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4))
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
}
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) }

describe('V1.3 brand system', () => {
  const tokens = css('w2-tokens.css')
  test('approved palette values are the tokens (independent literals)', () => {
    for (const [name, value] of [['--w2-white', '#f7f7fc'], ['--w2-lilac', '#eae7f6'], ['--w2-primary', '#5148a5'], ['--w2-ink', '#292345'], ['--w2-muted', '#676278'], ['--w2-warm', '#f8ebd9']])
      expect(tokens).toContain(`${name}: ${value};`)
  })
  test('no leftover deep-indigo/poster blue or old green palette in any stylesheet', () => {
    for (const f of allCss) for (const old of ['#202959', '#27338a', '#3f4bc2', '#3441b5', '#315e50', '#244c40', '#774bb5', '#62379c'])
      expect(css(f).toLowerCase(), `${f} still uses ${old}`).not.toContain(old)
  })
  test('hero, footer and app preview surfaces are light (no dark gradient backgrounds)', () => {
    const brand = css('brand-v13.css')
    expect(tokens).not.toMatch(/--w2-poster-sky:[^;]*(ink|primary-dark)/)
    expect(brand).toMatch(/\.w2-footer \{ background: var\(--w2-lilac\)/)
    expect(brand).toMatch(/\.platform-product-visual \{ background: var\(--w2-warm\)/)
  })
  test('text/background pairs meet WCAG AA 4.5:1', () => {
    for (const [fg, bg] of [['#676278', '#f7f7fc'], ['#676278', '#eae7f6'], ['#292345', '#eae7f6'], ['#292345', '#f8ebd9'], ['#676278', '#f8ebd9'], ['#ffffff', '#5148a5'], ['#5148a5', '#eae7f6'], ['#5148a5', '#f7f7fc'], ['#ffffff', '#3f3785']])
      expect(ratio(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
  })
  test('control borders reach 3:1 against the page and white', () => {
    expect(ratio('#8f89b5', '#ffffff')).toBeGreaterThanOrEqual(3)
    expect(ratio('#8f89b5', '#f7f7fc')).toBeGreaterThanOrEqual(3)
  })
  test('brand layer is the last stylesheet import of the website entry', () => {
    const main = readFileSync(`${dir}/website-main.tsx`, 'utf8')
    const imports = [...main.matchAll(/^import .*$/gm)].map(m => m[0])
    expect(imports[imports.length - 1]).toContain('./brand-v13.css')
  })
  test('no remote images are referenced by stylesheets or shipped assets', () => {
    for (const f of allCss) expect(css(f)).not.toMatch(/url\(\s*['"]?https?:/i)
  })
})
