import type { LiveLocale } from './routes'
type HomeCopy = {
  brand: string; tagline: string; title: string; subtitle: string; intro: string
  download: string; explore: string; services: string; servicesIntro: string
  serviceNames: readonly [string, string, string]
  serviceDescriptions: readonly [string, string, string]
  serviceStates: readonly [string, string, string]
  why: string; whyIntro: string; values: readonly { title: string; body: string }[]
  downloadTitle: string; downloadBody: string; downloadNote: string
  future: string; futureBody: string; petAlt: string; localAlt: string; careAlt: string
  closing: string; footerNote: string; menu: string
}
export const w2Copy: Record<LiveLocale, HomeCopy> = {
  'zh-TW': {
    brand: '毛孩生活中心', tagline: '用愛守護牠們的每一天',
    title: '因為愛，\n所以一直都在', subtitle: '守望天使 Guardian Care',
    intro: '從日常紀錄到照護陪伴，\n讓每一個毛孩，都被溫柔守護。',
    download: 'App 上架進度', explore: '探索我們的服務', services: '三大核心服務',
    servicesIntro: '從在地到未來，全方位守護毛孩的幸福',
    serviceNames: ['守望天使在地', '守望天使照護', 'AI／線上平台'],
    serviceDescriptions: ['從本機生活紀錄開始，珍藏與毛孩相伴的日常。', '在 Guardian「更多」進入照護工作台，整理個人照護事項。', '連結科技與照護的未來想像；AI、雲端與線上服務尚未開放。'],
    serviceStates: ['本機紀錄・下載即將推出', '本機個人照護', '規劃中・尚未開放'],
    why: '為什麼選擇守望天使', whyIntro: '從每一天的小事開始，讓陪伴更有溫度',
    values: [
      { title: '安心記錄', body: '從日常照護出發\n珍藏毛孩的生活點滴' },
      { title: '在地連結', body: '期待串起友善資源\n服務資訊仍在準備中' },
      { title: '科技陪伴', body: '探索數位照護的可能\nAI 與線上平台規劃中' },
      { title: '愛的延續', body: '重視每一份陪伴\n讓關心走進日常' },
    ],
    downloadTitle: '守望天使 App', downloadBody: '隨時隨地，守護毛孩的每一刻。\n讓愛，從手機開始延伸。',
    downloadNote: '正式商店連結準備中，開放後將於此公布。',
    future: '科技，讓愛更靠近', futureBody: 'AI / ONLINE\n規劃中・尚未開放',
    petAlt: '依偎在一起的黃金獵犬與灰白貓', localAlt: '友善店家前的黃金獵犬，品牌情境示意', careAlt: '照護者抱著貓咪，品牌情境示意',
    closing: '每一份愛，都能讓世界更溫柔。', footerNote: '守望不只停留在今天，而是每一天。', menu: '導覽',
  },
  'en-US': {
    brand: 'Pet Life Center', tagline: 'Caring for every day together',
    title: 'Because we care,\nwe are always here.', subtitle: 'Guardian Care',
    intro: 'From everyday memories to thoughtful care,\na little more love for every pet.',
    download: 'App status', explore: 'Explore our services', services: 'Three ways to care',
    servicesIntro: 'From everyday life to future possibilities, with pets at heart.',
    serviceNames: ['Guardian Local', 'Guardian Care', 'AI / Online platform'],
    serviceDescriptions: ['Keep device-based life records and cherish your everyday moments together.', 'Open the personal care workspace through More in Guardian.', 'A future vision for connected care. AI, cloud and online services are not available.'],
    serviceStates: ['Device-based records · download coming soon', 'Local personal care', 'Planned / not available'],
    why: 'Why Guardian Care', whyIntro: 'Thoughtful care starts with the little things.',
    values: [
      { title: 'Everyday care', body: 'Keep life’s small moments\nclose to your heart.' },
      { title: 'Local connections', body: 'Friendly local resources\nare being planned.' },
      { title: 'Thoughtful technology', body: 'AI and online care\nremain future plans.' },
      { title: 'Lasting love', body: 'Make room for care\nin every ordinary day.' },
    ],
    downloadTitle: 'The Guardian Care app', downloadBody: 'A little care, wherever life takes you.\nKeep your everyday companion close.',
    downloadNote: 'Official store links will appear here when available.',
    future: 'A kinder, connected future', futureBody: 'AI / ONLINE\nPlanned / not available',
    petAlt: 'A golden retriever and a grey-and-white cat cuddling', localAlt: 'A golden retriever outside a friendly shop; brand illustration', careAlt: 'A caregiver holding a cat; brand illustration',
    closing: 'Every act of love makes the world a little kinder.', footerNote: 'Caring for today, and every day to come.', menu: 'Menu',
  },
}
