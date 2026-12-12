import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import '../../src/public-site/w2-tokens.css'
import '../../src/public-site/brand-v13.css'
import { SearchMap } from '../../src/public-site/SearchMap'
import type { SearchRecord } from '../../src/public-site/search-contract'
// window.__harness.set(n) renders n plottable records; window.__harness.unmount() removes the whole component.
const make = (n: number, shift = 0): SearchRecord[] => Array.from({ length: n }, (_, i) => ({ id: 'h' + i, name: { 'zh-TW': '店' + i, 'en-US': 'Shop ' + i }, address: { 'zh-TW': '臺北市', 'en-US': 'Taipei' }, mainCategory: 'life', subCategory: 'grooming', searchCategory: 'grooming', location: { countryCode: 'TW', admin1: '臺北市' }, services: [], source: { name: { 'zh-TW': 'x', 'en-US': 'x' } },
  gps: { lat: 22 + (i % 400) * 0.01 + shift, lng: 120 + Math.floor(i / 400) * 0.01 + (i % 7) * 0.05 }, gpsSource: 'government' }) as unknown as SearchRecord)
function App() {
  const [records, setRecords] = useState<SearchRecord[]>([]), [sel, setSel] = useState<string | null>(null), [expanded, setExpanded] = useState(false)
  ;(window as any).__harness = { set: (n: number, shift = 0) => setRecords(make(n, shift)), select: (id: string | null) => setSel(id), moveFirst: (lat: number, lng: number) => setRecords(r => r.map((x, i) => i === 0 ? { ...x, gps: { lat, lng } } as SearchRecord : x)), selected: () => sel }
  return <div className="w2-site"><SearchMap records={records} selectedId={sel} onSelect={setSel} locale="zh-TW" expanded={expanded} onExpandedChange={setExpanded} /></div>
}
let root = createRoot(document.getElementById('root')!)
root.render(<App />)
;(window as any).__unmount = () => { root.unmount() }
;(window as any).__remount = () => { root = createRoot(document.getElementById('root')!); root.render(<App />) }
