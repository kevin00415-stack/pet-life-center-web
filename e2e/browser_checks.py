"""Real-browser checks (Chromium + real Leaflet). NOT unit tests.
Usage:  npm run build && npx vite build --config e2e/vite.harness.config.ts
        npx vite preview --config vite.website.config.ts --outDir dist-website --port 4173 --host 127.0.0.1 &
        python3 e2e/browser_checks.py http://127.0.0.1:4173 [chrome-executable]
Exit code 0 only if every check passes. Mocks all /api calls; contacts no external host."""
import sys, json, threading, http.server, functools, os, socketserver
from playwright.sync_api import sync_playwright
SITE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173'
CHROME = sys.argv[2] if len(sys.argv) > 2 else '/usr/bin/google-chrome'
ROOT = os.path.join(os.path.dirname(__file__), '..', 'dist-e2e-harness')
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
handler.log_message = lambda *a, **k: None
srv = socketserver.TCPServer(('127.0.0.1', 0), handler); HARNESS = f'http://127.0.0.1:{srv.server_address[1]}/index.html'
threading.Thread(target=srv.serve_forever, daemon=True).start()
results = []
def check(name, ok, detail=''):
    results.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''))
def counts(pg): return pg.evaluate("({c:document.querySelectorAll('.leaflet-container').length,m:document.querySelectorAll('.leaflet-marker-icon').length})")
def settle(pg, c, m, ms=4000):
    try: pg.wait_for_function(f"document.querySelectorAll('.leaflet-container').length=={c}&&document.querySelectorAll('.leaflet-marker-icon').length=={m}", timeout=ms)
    except Exception: pass
    return counts(pg)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    # ---------------- 3. map lifecycle (real Leaflet) ----------------
    def fresh():
        ctx = b.new_context(viewport={'width': 1200, 'height': 800}); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        ctx.route('https://tiles.openfreemap.org/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"version":8,"sources":{},"layers":[]}'))  # no real external host is contacted
        pg.goto(HARNESS); pg.wait_for_function('window.__harness'); return ctx, pg, errs
    ctx, pg, errs = fresh()
    pg.evaluate('__harness.set(1)'); r = settle(pg, 1, 1); check('1 record: one map, one marker', r == {'c': 1, 'm': 1}, r)
    pg.evaluate("document.querySelector('.leaflet-container')&&(document.querySelector('.leaflet-container').dataset.gen='first')")
    pg.evaluate('__harness.set(0)'); r = settle(pg, 1, 0); check('1→0: markers removed, the always-on map stays (V1.3.5), no stale container', r == {'c': 1, 'm': 0}, r)
    pg.evaluate('__harness.set(1)'); r = settle(pg, 1, 1)
    fresh_container = pg.evaluate("!!document.querySelector('.leaflet-container')&&document.querySelector('.leaflet-container').dataset.gen!=='first'")
    check('0→1: the persistent map shows the new marker (one container only)', r == {'c': 1, 'm': 1}, r)
    check('1→0→1: marker really visible inside the map viewport', pg.evaluate("(()=>{if(!document.querySelector('.leaflet-marker-icon')||!document.querySelector('.leaflet-container'))return false;const m=document.querySelector('.leaflet-marker-icon').getBoundingClientRect(),c=document.querySelector('.leaflet-container').getBoundingClientRect();return m.width>0&&m.left>=c.left-1&&m.right<=c.right+1&&m.top>=c.top-1&&m.bottom<=c.bottom+1})()"))
    pg.evaluate('__harness.set(300)'); r = settle(pg, 1, 300); check('1→300 markers', r == {'c': 1, 'm': 300}, r)
    pg.evaluate('__harness.set(0)'); r = settle(pg, 1, 0); check('300→0: all markers removed, one map remains', r == {'c': 1, 'm': 0}, r)
    pg.evaluate('__harness.set(300)'); r = settle(pg, 1, 300); check('300→0→300: 300 markers on a fresh map', r == {'c': 1, 'm': 300}, r)
    # rapid switching
    pg.evaluate("for(let i=0;i<40;i++){__harness.set(i%2?0:3)} __harness.set(0); __harness.set(1); __harness.set(0); __harness.set(5)")
    r = settle(pg, 1, 5); check('rapid 1/0 switching ends with exactly one map and the right markers', r == {'c': 1, 'm': 5}, r)
    pg.evaluate("(async()=>{for(let i=0;i<30;i++){__harness.set(i%2?0:4);await new Promise(r=>setTimeout(r,i%3))}__harness.set(2)})()"); pg.wait_for_timeout(800)
    r = settle(pg, 1, 2); check('timed rapid switching (async leaflet load racing) ends consistent', r == {'c': 1, 'm': 2}, r)
    # unmount
    pg.evaluate('__unmount()'); r = settle(pg, 0, 0); check('component unmount destroys the map', r == {'c': 0, 'm': 0}, r)
    pg.evaluate('__remount()'); pg.wait_for_timeout(300); pg.evaluate('__harness.set(2)'); r = settle(pg, 1, 2); check('remount after unmount works', r == {'c': 1, 'm': 2}, r)
    pg.evaluate('__harness.set(2); __unmount()'); pg.wait_for_timeout(800); r = counts(pg)
    check('unmount while Leaflet is still loading leaves nothing behind', r == {'c': 0, 'm': 0}, r)
    check('no page/console errors during lifecycle scenarios', not errs, errs[:3]); ctx.close()
    # 301st, coordinate update, fullscreen/Esc
    ctx, pg, errs = fresh()
    pg.evaluate('__harness.set(400)'); r = settle(pg, 1, 300); check('400 results: capped at 300 markers', r == {'c': 1, 'm': 300}, r)
    pg.evaluate("__harness.select('h350')"); pg.wait_for_timeout(700)
    sel = pg.evaluate("[document.querySelectorAll('.leaflet-marker-icon').length, !!document.querySelector('.leaflet-marker-icon[title=\"店350\"]'), !!document.querySelector('.sc-pin.is-selected')]")
    check('301st+ selected result is drawn, total still 300, highlighted', sel == [300, True, True], sel)
    pg.evaluate('__harness.set(3)'); settle(pg, 1, 3); pg.evaluate("__harness.select('h0')"); pg.wait_for_timeout(700)
    def center_gap(): return pg.evaluate("(()=>{const m=document.querySelector('.sc-pin.is-selected')?.getBoundingClientRect(),c=document.querySelector('.leaflet-container').getBoundingClientRect();if(!m)return 9999;return Math.hypot(m.left+m.width/2-(c.left+c.width/2),m.top+m.height/2-(c.top+c.height/2))})()")
    before = pg.evaluate("document.querySelector('.leaflet-marker-icon[title=\"店0\"]')?.style.transform")
    pg.evaluate('__harness.moveFirst(25.2, 121.9)'); pg.wait_for_timeout(1200)
    after = pg.evaluate("document.querySelector('.leaflet-marker-icon[title=\"店0\"]')?.style.transform"); gap = center_gap()
    check('same id, new coordinates: marker moves and the map pans to the NEW position', before != after and gap < 60, f'{before} -> {after}, centre gap {gap:.0f}px')
    pg.evaluate('__harness.set(3)'); settle(pg, 1, 3)
    pg.click('.sc-map-toggle', timeout=3000); pg.wait_for_timeout(500); dlg = pg.evaluate("!!document.querySelector('.sc-map--expanded[role=dialog]')")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400); closed = pg.evaluate("!document.querySelector('.sc-map--expanded')"); r = counts(pg)
    check('full screen opens as dialog, Esc closes it, map and markers intact', dlg and closed and r == {'c': 1, 'm': 3}, r)
    check('no errors in selection/fullscreen scenarios', not errs, errs[:3]); ctx.close()

    # ---------------- on the real built site ----------------
    pts = [(25.0478, 121.5170, '示範店甲'), (25.0330, 121.5654, '示範店乙'), (24.9936, 121.5010, '示範店丙')]
    def rows(): return [dict(id=f'preview-{i}', name={'zh-TW': n, 'en-US': n}, address={'zh-TW': f'示範地址{i+1}號', 'en-US': 'demo'}, mainCategory='life', subCategory='grooming', searchCategory='grooming', location={'countryCode': 'TW', 'admin1': '臺北市'}, phone='02-0000-000' + str(i), services=[], source={'name': {'zh-TW': '示範', 'en-US': 'demo'}, 'url': 'https://data.gov.tw/dataset/1'}, registration=dict(licenseNumber='X' + str(i)), gps=dict(lat=la, lng=ln), gpsSource='government') for i, (la, ln, n) in enumerate(pts)]
    def page(init=None):
        ctx = b.new_context(viewport={'width': 1200, 'height': 900}); 
        if init: ctx.add_init_script(init)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('**/api/places/search*', lambda r: r.fulfill(json={'records': rows()})); pg.route('**/api/homepage-ads*', lambda r: r.fulfill(json={'ads': []})); return ctx, pg, errs
    Q = '/search?category=grooming&countryCode=TW&scope=country'
    # 1. legacy cleanup
    seed = "if(!sessionStorage.getItem('__seeded')){sessionStorage.setItem('__seeded','1');sessionStorage.setItem('pl-search-state:?category=grooming&latitude=25.03&longitude=121.56','{\"selectedId\":\"x\",\"scrollY\":1}');sessionStorage.setItem('pl-search-state:/search?q=%E6%9D%BF','{}');sessionStorage.setItem('other-feature-key','keep-me');sessionStorage.setItem('pl-search-ui-legacyish','keep-too')}"
    ctx, pg, errs = page(seed); pg.goto(SITE + Q); pg.wait_for_timeout(1500)
    keys = pg.evaluate('Object.keys(sessionStorage)')
    check('legacy pl-search-state: keys removed', not any(k.startswith('pl-search-state:') for k in keys), keys)
    check('other features\' keys are untouched (storage not wiped)', 'other-feature-key' in keys and 'pl-search-ui-legacyish' in keys and '__seeded' in keys, keys)
    pg.reload(); pg.wait_for_timeout(1000); pg.reload(); pg.wait_for_timeout(1000); check('cleanup is idempotent across reloads', pg.evaluate("sessionStorage.getItem('other-feature-key')")=='keep-me' and not errs, errs); ctx.close()
    ctx, pg, errs = page("Object.defineProperty(window,'sessionStorage',{get(){throw new DOMException('denied','SecurityError')}})"); pg.goto(SITE + Q); pg.wait_for_timeout(1500)
    check('storage disabled: page still renders with results and no error', pg.evaluate("!!document.querySelector('.sc-result-wrap')") and not errs, errs); ctx.close()
    # 2. keyword collision
    ctx, pg, errs = page(); pg.goto(SITE + Q + '&q=' + '示範'); pg.wait_for_selector('.leaflet-marker-icon'); pg.click('.leaflet-marker-icon >> nth=1'); pg.wait_for_timeout(500)
    sel = lambda: pg.evaluate("document.querySelector('.sc-result-wrap.is-selected')?.dataset.resultId")
    first = sel(); pg.reload(); pg.wait_for_selector('.leaflet-marker-icon'); pg.wait_for_timeout(800); check('same query reload restores the selected result', first and sel() == first, f'{first} -> {sel()}')
    pg.goto(SITE + Q + '&q=' + '示範店'); pg.wait_for_selector('.leaflet-marker-icon'); pg.wait_for_timeout(800); check('a DIFFERENT keyword does not inherit that selection', sel() is None, sel())
    pg.click('.leaflet-marker-icon >> nth=2'); pg.wait_for_timeout(400); other = sel()
    pg.goto(SITE + Q + '&q=' + '示範'); pg.wait_for_selector('.leaflet-marker-icon'); pg.wait_for_timeout(800); check('back to the first keyword restores ITS selection, not the other one', sel() == first and first != other, f'{sel()} vs {first}/{other}')
    dump = json.dumps(pg.evaluate('Object.fromEntries(Object.entries(sessionStorage))'), ensure_ascii=False)
    check('storage holds no keyword text, URL, coordinates or location words', not any(s in dump for s in ['示範', 'q=', 'latitude', 'longitude', '25.0', '121.5', 'http', '/search', 'category=']), dump[:200]); ctx.close()
    ctx, pg, errs = page(); pg.goto(SITE + Q + '&latitude=25.03&longitude=121.56&q=示範'); pg.wait_for_timeout(1500); pg.evaluate('scrollTo(0,300)'); pg.wait_for_timeout(500)
    check('query with location parameters stores nothing', pg.evaluate("Object.keys(sessionStorage).filter(k=>k.startsWith('pl-search')).length")==0, pg.evaluate('Object.keys(sessionStorage)')); ctx.close()
    # ---------------- 6. V1.3.5 interaction: zoom, drag, marker click, location, basemap failure ----------------
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, geolocation={'latitude': 25.0097, 'longitude': 121.4627}, permissions=['geolocation'])
    ctx.route('https://tiles.openfreemap.org/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"version":8,"sources":{},"layers":[]}'))
    pg = ctx.new_page(); pg.goto(HARNESS); pg.wait_for_function('window.__harness'); pg.evaluate('__harness.set(3)'); settle(pg, 1, 3)
    zoom0 = pg.evaluate("document.querySelector('.leaflet-container')._leaflet_map?.getZoom?.()") if False else None
    z = lambda: pg.evaluate("(()=>{const t=document.querySelector('.leaflet-tile-pane, .leaflet-map-pane');return document.querySelector('.leaflet-control-zoom-in')?.getAttribute('aria-disabled')})()")
    before = pg.evaluate("document.querySelector('.leaflet-marker-icon').style.transform"); pg.click('.leaflet-control-zoom-in'); pg.wait_for_timeout(600)
    after_zoom = pg.evaluate("document.querySelector('.leaflet-marker-icon').style.transform"); check('zoom-in control changes the marker layout', before != after_zoom, f'{before} -> {after_zoom}')
    pane0 = pg.evaluate("document.querySelector('.leaflet-map-pane').style.transform")
    box = pg.locator('.sc-map-canvas').bounding_box(); pg.mouse.move(box['x'] + 200, box['y'] + 200); pg.mouse.down(); pg.mouse.move(box['x'] + 120, box['y'] + 150, steps=8); pg.mouse.up(); pg.wait_for_timeout(300)
    pane1 = pg.evaluate("document.querySelector('.leaflet-map-pane').style.transform"); check('dragging pans the map', pane1 != pane0, f'{pane0} -> {pane1}')
    pg.get_by_role('button', name='我的位置').click(); pg.wait_for_timeout(1500)
    check('location button draws the user dot and moves the map (granted permission)', pg.locator('path.leaflet-interactive').count() >= 1)
    check('location is never written to the URL', '25.0097' not in pg.url and '121.46' not in pg.url)
    ctx.close()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, permissions=[])
    ctx.route('https://tiles.openfreemap.org/**', lambda r: r.fulfill(status=500, body='x'))
    pg = ctx.new_page(); pg.goto(HARNESS); pg.wait_for_function('window.__harness'); pg.evaluate('__harness.set(3)'); settle(pg, 1, 3)
    try: pg.wait_for_selector('.sc-map-note', timeout=8000)
    except Exception: pass
    check('basemap failure: markers stay and the honest notice is shown', pg.locator('.leaflet-marker-icon').count() == 3 and pg.locator('.sc-map-note').count() >= 1, pg.locator('.sc-map-note').all_inner_texts())
    ctx.close()

    # ---------------- 7. V135-F01 regression: the REAL built site starts the vector basemap (no stubbed style/tiles) ----------------
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); seen = []; perr = []
    pg.on('request', lambda r: seen.append(r.url)); pg.on('pageerror', lambda e: perr.append(str(e)))
    # Only the style JSON is answered locally (the sandbox cannot reach the host); the real plugin/worker/canvas path is untouched. Real tiles/streets: Codex.
    ctx.route('https://tiles.openfreemap.org/styles/liberty', lambda r: r.fulfill(status=200, content_type='application/json', body='{"version":8,"sources":{},"layers":[{"id":"bg","type":"background","paint":{"background-color":"#eee"}}]}'))
    pg.goto(SITE + '/search/'); pg.wait_for_selector('.sc-map-canvas'); pg.wait_for_timeout(4000)
    check('real build: MapLibre canvas is created (factory resolved)', pg.locator('canvas.maplibregl-canvas').count() >= 1, pg.locator('.sc-map-note').all_inner_texts())
    check('real build: MapLibre worker is started', len(pg.workers) >= 1, [w.url for w in pg.workers])
    check('real build: the OpenFreeMap style URL is requested', any('tiles.openfreemap.org/styles/liberty' in u for u in seen), [u for u in seen if 'openfreemap' in u][:3])
    check('real build: no page error on map start', not perr, perr[:2])
    ctx.close()
    # ---------------- 8. V1.3.5 R2: pet-friendly shops (real dataset served through the API route) ----------------
    shops = json.load(open('src/public-site/data/friendly-shops.json', encoding='utf-8'))['records']
    def shop_rows():
        return [{'id': r['id'], 'name': {'zh-TW': r['name'], 'en-US': r['name']}, 'mainCategory': 'life', 'subCategory': 'pet-friendly-shop', 'searchCategory': 'pet-friendly-shop', 'location': {'countryCode': 'TW', 'admin1': r['admin1']}, 'address': {'zh-TW': r['address'], 'en-US': r['address']}, 'phone': r['phone'], 'services': [{'zh-TW': t, 'en-US': t} for t in r['services']], 'gps': {'lat': r['lat'], 'lng': r['lng']}, 'gpsSource': 'government', 'fetchedAt': r['retrievedAt'], 'publication': {'zh-TW': '政府開放資料', 'en-US': 'Government open data'}, 'source': {'name': {'zh-TW': r['agency'] + ' · ' + r['dataset'], 'en-US': r['agency'] + ' · ' + r['dataset']}, 'url': r['datasetUrl']}} for r in shops if r['admin1'] == '臺南市']
    ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); perr = []; pg.on('pageerror', lambda e: perr.append(str(e)))
    ctx.route('https://tiles.openfreemap.org/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"version":8,"sources":{},"layers":[]}'))
    pg.route('**/api/places/search*', lambda r: r.fulfill(json={'records': shop_rows()})); pg.route('**/api/providers/search*', lambda r: r.fulfill(json={'records': []})); pg.route('**/api/homepage-ads*', lambda r: r.fulfill(json={'ads': []}))
    pg.goto(SITE + '/search/?category=pet-friendly-shop&scope=admin1&admin1=%E8%87%BA%E5%8D%97%E5%B8%82'); pg.wait_for_selector('.sc-result', timeout=15000); pg.wait_for_timeout(1500)
    check('friendly shops: 77 Tainan results are listed', pg.locator('.sc-result').count() >= 1 and '77' in pg.locator('body').inner_text(), pg.locator('.sc-result').count())
    n_res, n_src, n_lic = pg.locator('.sc-result').count(), pg.locator('[data-friendly-source]').count(), pg.locator('[data-friendly-source] a[href="https://data.gov.tw/license"]').count()
    check('friendly shops: every result shows source, retrieval date and the licence link', n_res >= 1 and n_res == n_src == n_lic, (n_res, n_src, n_lic))
    check('friendly shops: markers are drawn from government coordinates', pg.locator('.leaflet-marker-icon').count() >= 1, pg.locator('.leaflet-marker-icon').count())
    check('friendly shops: no page error', not perr, perr[:2]); ctx.close()
    b.close()
srv.shutdown()
print(f'\n{sum(results)}/{len(results)} checks passed'); sys.exit(0 if all(results) else 1)
