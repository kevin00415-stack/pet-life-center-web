import { useEffect, useRef, useState } from 'react'
import { adStatus, managedAdImage, parseAd } from './homepage-ads'
import type { HomepageAd } from './homepage-ads'
import { AdCard, ownerDefaults } from './HomepageAds'
import { AdRegionFields } from './AdRegionFields'
import { LocalAdImageStore } from './owner-ad-images'
import type { AdImageField } from './owner-ad-images'
import { ownerRequestOptions, ownerResponse, parseOwnerIdentity } from './owner-access'
import type { OwnerIdentity } from './owner-access'
import './owner-ads.css'

const fields = { label: '內部名稱', title: '標題', subtitle: '副標題', imageUrl: 'Banner 圖片 URL', mobileImageUrl: '手機圖片 URL（可留空）', ctaLabel: 'CTA 按鈕文字', targetUrl: '正式目標 URL', youtubeUrl: 'YouTube URL / videoId' } as const
const statuses = { Draft: '素材未齊', Scheduled: '已排程', Active: '上架中', Expired: '已到期', Disabled: '已下架' }
function localTime(value: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
function usePrivateImage(url: string, authorized: boolean) {
  const [preview, setPreview] = useState<{ source: string; blob: string } | null>(null)
  useEffect(() => {
    if (!managedAdImage(url) || !authorized) { setPreview(null); return }
    const controller = new AbortController()
    let objectUrl = ''
    void fetch('/api/owner/ad-image?path=' + encodeURIComponent(url), { ...ownerRequestOptions, signal: controller.signal })
      .then(response => { if (!response.ok) throw Error(); return response.blob() })
      .then(blob => { if (!controller.signal.aborted) { objectUrl = URL.createObjectURL(blob); setPreview({ source: url, blob: objectUrl }) } })
      .catch(() => { if (!controller.signal.aborted) setPreview(null) })
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [url, authorized])
  return authorized && preview?.source === url ? preview.blob : undefined
}
function OwnerPreview({ ad, authorized, width, setWidth, localImages }: { ad: HomepageAd; authorized: boolean; width: number; setWidth: (width: number) => void; localImages: LocalAdImageStore }) {
  const [size, setSize] = useState({ available: 360, height: 500 })
  const frame = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const desktop = usePrivateImage(ad.imageUrl, authorized)
  const mobile = usePrivateImage(ad.mobileImageUrl, authorized)
  useEffect(() => {
    if (!frame.current || !card.current) return
    const observer = new ResizeObserver(() => setSize({ available: frame.current!.clientWidth, height: card.current!.offsetHeight }))
    observer.observe(frame.current); observer.observe(card.current)
    return () => observer.disconnect()
  }, [])
  const scale = Math.min(1, size.available / width)
  return <section className="owner-preview" aria-label="廣告即時預覽">
    <header><h2>廣告預覽</h2><p>尚未儲存的內容不會公開。依選擇寬度等比例顯示。</p></header>
    <div className="owner-toolbar" aria-label="預覽尺寸">{[320,360,390,960].map(value => <button key={value} aria-pressed={width === value} onClick={() => setWidth(value)}>{value === 960 ? '桌面 960px' : `手機 ${value}px`}</button>)}</div>
    <div ref={frame} className="owner-preview-frame" style={{ height: size.height * scale }}>
      <div ref={card} className="owner-preview-canvas" style={{ width, transform: `scale(${scale})` }}>
        <AdCard key={ad.id} ad={ad} english={ad.locale === 'en-US'} previewMode={width === 960 ? 'desktop' : 'mobile'} previewImages={{ desktop: localImages.get(ad.id, 'imageUrl')?.url || desktop, mobile: localImages.get(ad.id, 'mobileImageUrl')?.url || mobile }}/>
      </div>
    </div>
  </section>
}
export default function OwnerAds() {
  const [saved, setSaved] = useState(ownerDefaults)
  const [drafts, setDrafts] = useState(ownerDefaults)
  const [selected, setSelected] = useState('hero-2')
  const [identity, setIdentity] = useState<OwnerIdentity | null>(null)
  const [loginAvailable, setLoginAvailable] = useState(false)
  const [sessionMessage, setSessionMessage] = useState('正在確認登入狀態…')
  const [confirmNavigation, setConfirmNavigation] = useState<'login' | 'logout' | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const [capabilities, setCapabilities] = useState({ targeting: false, uploads: false })
  const [busy, setBusy] = useState(false)
  const [confirmReload, setConfirmReload] = useState(false)
  const [localImages] = useState(() => new LocalAdImageStore())
  const [, refreshLocalImages] = useState(0)
  const [imageErrors, setImageErrors] = useState<Record<string, string>>({})
  const [previewWidth, setPreviewWidth] = useState(360)
  useEffect(() => () => localImages.clear(), [localImages])
  const [notice, setNotice] = useState('尚未驗證，儲存與上傳停用。可先編輯草稿及預覽。')
  const operation = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/owner/session', { ...ownerRequestOptions, signal: controller.signal })
      .then(ownerResponse).then(data => {
        const user = parseOwnerIdentity(data)
        if (!controller.signal.aborted) { setIdentity(user); setLoginAvailable(true); setSessionMessage('已登入，請載入廣告後開始管理。') }
      }).catch(error => {
        if (!controller.signal.aborted) { setLoginAvailable([401,403].includes(error.status)); setSessionMessage(error instanceof Error ? error.message : '無法確認登入狀態。') }
      })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    if (!identity) return
    const expire = () => {
      operation.current?.abort(); setBusy(false); setAuthorized(false); setIdentity(null)
      setCapabilities({ targeting: false, uploads: false })
      setSessionMessage('登入已到期，請重新登入。')
      setNotice('登入已到期，上傳與儲存已停用；本頁草稿及本機圖片仍保留。')
    }
    const timer = window.setTimeout(expire, Math.max(0, identity.expiresAt - Date.now()))
    const check = () => { if (Date.now() >= identity.expiresAt) expire() }
    window.addEventListener('focus', check)
    return () => { window.clearTimeout(timer); window.removeEventListener('focus', check) }
  }, [identity])
  const ad = drafts.find(row => row.id === selected)!
  const hasLocalImages = localImages.hasSlot(selected)
  const dirty = localImages.size > 0 || JSON.stringify(drafts) !== JSON.stringify(saved)
  let validation = ''
  try { parseAd(ad) } catch (error) { validation = error instanceof Error ? error.message : '請檢查欄位' }
  const targetingBlocked = !!(ad.targetCountry || ad.targetCity) && !capabilities.targeting
  useEffect(() => { document.title = '首頁廣告管理 | 毛孩生活中心 Pet Life Center'; return () => operation.current?.abort() }, [])
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function edit(change: Partial<HomepageAd>) { setDrafts(rows => rows.map(row => row.id === selected ? { ...row, ...change } : row)) }
  function clearAuth() {
    operation.current?.abort()
    setIdentity(null); setAuthorized(false); setCapabilities({ targeting: false, uploads: false }); setBusy(false)
    setSessionMessage('請重新登入以確認管理權限。')
  }
  async function navigateAuth(action: 'login' | 'logout', confirmed = false) {
    if (dirty && !confirmed) { setConfirmNavigation(action); return }
    if (action === 'login') { clearAuth(); window.location.assign('/api/owner/login'); return }
    if (!identity) return
    setBusy(true)
    try {
      await ownerResponse(await fetch('/api/owner/logout', { ...ownerRequestOptions, method: 'POST', headers: { ...ownerRequestOptions.headers, 'X-Owner-CSRF': identity.csrfToken } }))
      clearAuth(); setConfirmNavigation(null)
      setNotice('已登出本瀏覽器的廣告管理；本機草稿及圖片仍保留。')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '登出未完成，請重試。')
    } finally { setBusy(false) }
  }
  async function request(method: 'GET' | 'PUT') {
    if (!identity || identity.expiresAt <= Date.now()) { clearAuth(); setNotice('請先登入管理者帳號。'); return }
    if (method === 'PUT' && (!authorized || localImages.hasSlot(selected))) { setNotice('本機圖片尚未上傳；請先取消本機選取，或在完成驗證及 R2 設定後明確上傳至 Preview。'); return }
    const controller = new AbortController()
    operation.current = controller
    setBusy(true); setConfirmReload(false)
    try {
      if (method === 'PUT') parseAd(ad)
      const response = await fetch('/api/owner/ads', { ...ownerRequestOptions, method, signal: controller.signal, headers: { ...ownerRequestOptions.headers, ...(method === 'PUT' ? { 'Content-Type': 'application/json', 'X-Owner-CSRF': identity.csrfToken } : {}) }, ...(method === 'PUT' ? { body: JSON.stringify(ad) } : {}) })
      const data = await ownerResponse(response)
      if (controller.signal.aborted) return
      if (!Array.isArray(data.ads) || !ownerDefaults().every(base => data.ads.some((item: HomepageAd) => item.id === base.id))) throw Error('回傳資料不完整，請重新載入')
      data.ads.forEach(parseAd)
      setAuthorized(true)
      setCapabilities({ targeting: data.capabilities?.targeting === true, uploads: data.capabilities?.uploads === true })
      setSaved(data.ads)
      if (method === 'GET') { localImages.clear(); refreshLocalImages(version => version + 1); setImageErrors({}) }
      // A per-slot save preserves every other unsaved draft and its conflict version.
      setDrafts(rows => method === 'GET' ? data.ads : rows.map(row => row.id === selected ? data.ads.find((item: HomepageAd) => item.id === selected) : row))
      setNotice(method === 'PUT' ? '此廣告已儲存至 Preview；首頁會在 30 秒內重新讀取。' : '管理者權限確認成功，已載入 Preview 儲存內容。')
    } catch (error) {
      if (!controller.signal.aborted) {
        if (!(error instanceof Error && 'status' in error && [409,422].includes(Number(error.status)))) clearAuth()
        setNotice(error instanceof Error ? error.message : '無法連線，草稿已保留')
      }
    } finally { if (!controller.signal.aborted) setBusy(false) }
  }
  async function chooseLocal(file: File, field: AdImageField) {
    const slot = selected
    const key = slot + ':' + field
    setImageErrors(errors => ({ ...errors, [key]: '' }))
    try {
      const image = await localImages.choose(slot, field, file)
      if (!image) return
      refreshLocalImages(version => version + 1)
      setPreviewWidth(current => field === 'imageUrl' ? 960 : current === 960 ? 360 : current)
      setNotice((field === 'imageUrl' ? '桌面' : '手機') + '圖片已在本機預覽，尚未上傳或儲存。')
    } catch (error) {
      const message = error instanceof Error ? error.message : '無法讀取圖片，原預覽已保留。'
      setImageErrors(errors => ({ ...errors, [key]: message }))
      setNotice(message)
    }
  }
  function cancelLocal(slot: string, field?: AdImageField) {
    if (field) localImages.cancel(slot, field)
    else localImages.clearSlot(slot)
    refreshLocalImages(version => version + 1)
    setImageErrors(errors => Object.fromEntries(Object.entries(errors).filter(([key]) => field ? key !== slot + ':' + field : !key.startsWith(slot + ':'))))
  }
  async function upload(field: AdImageField) {
    const local = localImages.get(selected, field)
    if (!authorized || !capabilities.uploads || !local) return
    if (!identity || identity.expiresAt <= Date.now()) { clearAuth(); setNotice('請重新登入後再上傳；本機圖片已保留。'); return }
    const controller = new AbortController()
    operation.current = controller
    setBusy(true)
    try {
      const response = await fetch('/api/owner/ad-images', { ...ownerRequestOptions, method: 'POST', signal: controller.signal, headers: { ...ownerRequestOptions.headers, 'X-Owner-CSRF': identity.csrfToken, 'Content-Type': local.type }, body: local.file })
      const data = await ownerResponse(response)
      if (controller.signal.aborted) return
      if (!managedAdImage(data.imageUrl)) throw Error('圖片回應無效，原圖片未變更')
      edit({ [field]: data.imageUrl })
      cancelLocal(selected, field)
      setNotice('圖片已上傳至 Preview，請儲存此廣告以套用。尚未儲存前不會取代首頁圖片。')
    } catch (error) {
      if (!controller.signal.aborted) {
        if (!(error instanceof Error && 'status' in error && [413,415,422].includes(Number(error.status)))) clearAuth()
        setNotice(error instanceof Error ? error.message : '上傳失敗，本機預覽與原圖片已保留')
      }
    }
    finally { if (!controller.signal.aborted) setBusy(false) }
  }
  return <main className="owner-ads">
    <header className="owner-heading"><a href="/">← 毛孩生活中心 Pet Life Center</a><h1>首頁廣告管理</h1><p>編輯素材、安排檔期，預覽每一種螢幕。</p><span className="owner-mode">Preview 專用 · 尚未開放正式環境管理</span></header>
    <p className="owner-notice" role="status" aria-live="polite">{notice}</p>
    <section className="owner-auth" aria-label="管理者驗證">
      <p role="status">{identity ? `已登入：${identity.email}（廣告管理者）` : sessionMessage}</p>
      <div className="owner-toolbar">
        {!identity && <button disabled={busy || !loginAvailable} onClick={() => navigateAuth('login')}>使用 Google 登入</button>}
        <button disabled={busy || !identity} onClick={() => { if (dirty) setConfirmReload(true); else void request('GET') }}>載入廣告</button>
        <button className="owner-secondary" disabled={busy || !identity} onClick={() => void navigateAuth('logout')}>登出</button>
      </div>
      {confirmNavigation && <div role="alert"><p>{confirmNavigation === 'login' ? '前往 Google 登入會離開本頁，並清除未儲存草稿及本機圖片。確定繼續？' : '確定登出廣告管理？本頁草稿及本機圖片會保留。'}</p><button onClick={() => navigateAuth(confirmNavigation, true)}>{confirmNavigation === 'login' ? '捨棄草稿並登入' : '確認登出'}</button> <button onClick={() => setConfirmNavigation(null)}>留在本頁</button></div>}
      {confirmReload && <div role="alert"><p>載入將取代所有未儲存草稿。</p><button disabled={busy} onClick={() => void request('GET')}>捨棄草稿並載入</button> <button onClick={() => setConfirmReload(false)}>繼續編輯</button></div>}
      <p>僅限指定的 Google 管理者帳號。未登入仍可選圖與本機預覽，不能上傳或儲存。登入最長 15 分鐘；登出只結束本瀏覽器的廣告管理登入，不會登出 Google。</p>
    </section>
    <details className="owner-brand"><summary>Hero 1 · 固定品牌主圖（唯讀）</summary><p>毛孩生活中心 Pet Life Center 固定第一張、不可關閉，保留 Guardian 產品入口。</p></details>
    <nav className="owner-toolbar owner-slots" aria-label="選擇廣告">{drafts.map(row => <button key={row.id} aria-pressed={selected === row.id} disabled={busy} onClick={() => setSelected(row.id)}><strong>{row.slot === 'product-1' ? '商品廣告' : row.slot === 'hero-2' ? '首頁廣告 2' : '首頁廣告 3'}</strong><small>{statuses[adStatus(row)]}{localImages.hasSlot(row.id) || JSON.stringify(row) !== JSON.stringify(saved.find(item => item.id === row.id)) ? ' · 未儲存' : ''}</small></button>)}</nav>
    <div className="owner-workbench"><div className="owner-editor">
      <fieldset disabled={busy}><legend>刊登設定</legend><div className="owner-fields">
        <label className="owner-toggle"><input type="checkbox" checked={ad.enabled} onChange={event => edit({ enabled: event.target.checked })}/><span>啟用（儲存後生效）</span></label>
        <label>排序（品牌固定第一張）<input type="number" min="0" max="99" value={ad.order} onChange={event => edit({ order: Number(event.target.value) })}/></label>
        <label>廣告標示<select value={ad.sponsoredLabel} onChange={event => edit({ sponsoredLabel: event.target.value as HomepageAd['sponsoredLabel'] })}>{['毛孩好物','精選好物','合作推薦'].map(value => <option key={value}>{value}</option>)}</select></label>
        <label>語系<select value={ad.locale} onChange={event => edit({ locale: event.target.value as HomepageAd['locale'] })}><option>zh-TW</option><option>en-US</option></select></label>
        {(['startAt','endAt'] as const).map(key => <label key={key}>{key === 'startAt' ? '開始' : '結束'}<input type="datetime-local" value={localTime(ad[key])} onChange={event => edit({ [key]: event.target.value && Number.isFinite(Date.parse(event.target.value)) ? new Date(event.target.value).toISOString() : '' })}/></label>)}
      </div><p className="owner-help">裝置時區：{Intl.DateTimeFormat().resolvedOptions().timeZone}。開始時間含、結束時間不含；留空表示不限。</p>
      <AdRegionFields value={{ country: ad.targetCountry || '', city: ad.targetCity || '' }} onChange={value => edit({ targetCountry: value.country, targetCity: value.city })}/>
      <p className="owner-help">國家與城市獨立於語系。不限國家時顯示於所有地區；指定城市只在訪客選擇該城市時顯示。</p>
      {authorized && !capabilities.targeting && <p className="owner-warning">目前資料表尚未啟用地區欄位；指定地區的廣告暫時無法儲存。</p>}
      </fieldset>
      <fieldset disabled={busy}><legend>圖片與內容</legend>
        <div className="owner-uploads">{(['imageUrl','mobileImageUrl'] as const).map(field => {
          const local = localImages.get(selected, field)
          const label = field === 'imageUrl' ? '桌面' : '手機'
          const error = imageErrors[selected + ':' + field]
          return <div className="owner-image-picker" key={field}>
            <label htmlFor={'owner-' + field}>{field === 'imageUrl' ? '上傳桌面圖片' : '上傳手機圖片（選填）'}</label>
            <input id={'owner-' + field} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" aria-describedby={'owner-' + field + '-help'} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void chooseLocal(file, field) }}/>
            <p id={'owner-' + field + '-help'} className="owner-help">{local ? `${local.file.name} · ${local.width} × ${local.height}px · 僅本機預覽` : '選擇檔案即可本機預覽，不會自動上傳。'}</p>
            {error && <p className="owner-warning" role="alert">{error}</p>}
            {local && <><img className="owner-local-thumb" src={local.url} alt={label + '圖片本機預覽'}/>
              <div className="owner-toolbar"><button type="button" className="owner-secondary" onClick={() => { cancelLocal(selected, field); setNotice('已取消' + label + '圖片的本機選取，原圖片未變更。') }}>取消{label}圖片</button>
                <button type="button" disabled={!authorized || !capabilities.uploads} onClick={() => void upload(field)}>上傳{label}圖片至 Preview</button></div>
            </>}
          </div>
        })}</div>
        <p className="owner-help">JPG／PNG／WebP，每張 5 MB 內、寬高各 8192px 內。可再次選檔更換。圖片只保留在本頁，重新整理即清除；手機未設定時沿用桌面圖片。</p>
        {(!authorized || !capabilities.uploads) && <p className="owner-help">目前僅允許本機圖片預覽；未完成驗證及 R2 設定前，上傳保持停用。</p>}
        <div className="owner-fields">{Object.entries(fields).map(([key,label]) => <label key={key} className={key === 'subtitle' ? 'owner-wide' : undefined}>{label}{key === 'subtitle'
          ? <textarea maxLength={400} rows={3} value={ad.subtitle} onChange={event => edit({ subtitle: event.target.value })}/>
          : <input type="text" maxLength={key.endsWith('Url') ? 2048 : 400} value={ad[key as keyof typeof fields]} onChange={event => edit({ [key]: event.target.value })}/>}</label>)}</div>
      </fieldset>
      {validation && <p className="owner-warning" role="alert">{validation}</p>}
      <div className="owner-savebar">{hasLocalImages && <p className="owner-help">此廣告包含僅供本機預覽的圖片，儲存暫停；選檔不會變更原圖片 URL。</p>}<span>{hasLocalImages || JSON.stringify(ad) !== JSON.stringify(saved.find(item => item.id === selected)) ? '此廣告有未儲存變更' : '此廣告沒有未儲存變更'}</span><div className="owner-toolbar">
        <button disabled={!authorized || busy || hasLocalImages || !!validation || targetingBlocked} onClick={() => void request('PUT')}>Save 儲存此 slot</button>
        <button className="owner-secondary" disabled={busy} onClick={() => { cancelLocal(selected); setDrafts(rows => rows.map(row => row.id === selected ? { ...saved.find(item => item.id === selected)! } : row)); setNotice('已取消此廣告的未儲存修改。') }}>Cancel 取消</button>
      </div></div>
    </div><OwnerPreview ad={ad} authorized={authorized} width={previewWidth} setWidth={setPreviewWidth} localImages={localImages}/></div>
    <p className="owner-rights">請使用具有商用授權的圖片、影片與文案，並確認人物肖像及商標使用權。商品宣稱需先核准；不填入虛構價格或療效。</p>
  </main>
}

