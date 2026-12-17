import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { stageGovernmentSnapshots } from './scripts/lib/gov-snapshot-stage'
import { routes, liveLocales, internalHref } from './src/public-site/routes'
import { metadataTags, sitemapXml, robotsTxt } from './src/public-site/site-url'

export default defineConfig(({ mode }) => {
  // Approved public search must survive a clean canonical website build.
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const publicSearch = process.env.VITE_PUBLIC_SEARCH_ENABLED ?? env.VITE_PUBLIC_SEARCH_ENABLED ?? 'true'
  if (!['true', 'false'].includes(publicSearch)) throw new Error('VITE_PUBLIC_SEARCH_ENABLED must be true or false')
  return {
  define: { 'import.meta.env.VITE_PUBLIC_SEARCH_ENABLED': JSON.stringify(publicSearch) },
  base: '/', publicDir: false,
  plugins: [react(), {
    name: 'website-static-route-entries',
    transformIndexHtml: { order: 'pre', handler: () => readFileSync(resolve('website/index.html'), 'utf8') },
    async closeBundle() {
      const output = resolve('dist-website')
      const html = readFileSync(resolve(output, 'index.html'), 'utf8')
      const paths = new Set<string>(['/website', '/owner/ads', '/owner/data', ...Object.values(routes)])
      for (const locale of liveLocales) for (const key of Object.keys(routes) as (keyof typeof routes)[]) {
        paths.add(internalHref(key, locale))
        paths.add(`/${locale}${routes[key] === '/' ? '' : routes[key]}`)
      }
      const pageHtml = (path: string) => html.replace('</head>', (path.startsWith('/owner/') ? '<meta name="robots" content="noindex,nofollow">' : metadataTags(path)) + '</head>')
      writeFileSync(resolve(output, 'index.html'), pageHtml('/'))
      writeFileSync(resolve(output, 'sitemap.xml'), sitemapXml())
      writeFileSync(resolve(output, 'robots.txt'), robotsTxt)
      for (const path of paths) {
        if (path === '/') continue
        mkdirSync(resolve(output, path.slice(1)), { recursive: true })
        writeFileSync(resolve(output, path.slice(1), 'index.html'), pageHtml(path))
      }
      writeFileSync(resolve(output, '404.html'), html)
      // V1.3.4: ship only validated government snapshots (input dir: GOV_SNAPSHOT_DIR or ./data/gov-snapshots). Build-only; no deploy.
      await stageGovernmentSnapshots(process.env.GOV_SNAPSHOT_DIR ?? 'data/gov-snapshots', output, new Date(), console.warn, { required: process.env.GOV_SNAPSHOT_REQUIRED === '1' })
    },
  }],
  server: { host: '127.0.0.1', fs: { allow: [process.cwd()] } },
  build: { outDir: 'dist-website', emptyOutDir: true },
  }
})
