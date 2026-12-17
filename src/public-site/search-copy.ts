import { localeSchema } from './routes'
const zh = {
 rescuePopular: '救援認養', rescueHint: '已加入農業部公立收容所公示資料；可依縣市及名稱搜尋。這是收容所資訊，不是即時待認養動物名單。',
 homeCareHint: '到府照護目前僅顯示具有可辨識地址與縣市的地點資料，不保證涵蓋無公開營業地址的業者。請向業者確認實際到府服務範圍。',
 title: '毛孩搜尋中心', intro: '依服務分類與地區，查找台灣的動物醫院、寄宿與照護服務。', placeholder: '輸入店家、服務或公園名稱…',
 keyword: '關鍵字', city: '搜尋範圍', country: '國家／地區', invalidCountry: '此國家／地區尚未開放', allCities: '請選擇縣市', cityRequired: '24H 急診醫院 請先選擇縣市，才能搜尋。',
 locationHint: '各分類已加入政府開放資料或可核實公示紀錄；涵蓋地區與資料性質不同，不是全台完整名錄。登記名稱不等於專業資格或目前接案。',
 countrySearch: '全台搜尋', countryHint: '可選全台或指定縣市；結果依來源名冊範圍篩選，不會把未涵蓋地區誤當成沒有服務。公示資料整理日：2026-11-30。',
 category: '服務分類', allCategories: '請選擇服務分類', submit: '搜尋', popular: '熱門入口', results: '搜尋結果',
 sourcePending: '正式資料來源尚未接入，目前沒有可查詢的店家資料。搜尋結果不代表當地服務的實際數量。',
 empty: '0 筆結果', emptyBody: '沒有符合目前條件的資料；未自動放寬分類或地區。你可以自行修改條件再搜尋。',
 loading: '正在搜尋…', error: '搜尋暫時無法完成，請重試。', retry: '重新搜尋', invalid: '搜尋條件無效或包含尚未支援的地點條件。請重新選擇台灣、縣市及服務分類後搜尋。',
 count: '筆結果', unknown: '未提供', address: '地址', phone: '電話', hours: '營業時間', services: '服務', gps: '座標', distance: '距離', updated: '更新時間',
 contact: '聯絡', navigate: '導航', useMyLocation: '使用我目前的位置', locating: '定位中…', locationReady: '已依您的位置預選縣市，可自行更正。', locationAmbiguous: '您的位置靠近縣市交界，無法確定屬於哪一縣市，請從下列候選自行確認：', locationSuggest: '您的位置可能在下列縣市，請點選其中一個確認（不會自動套用）：', locationUnreliable: '定位精確度不足或無法判定，請手動選擇縣市。', locationDenied: '未取得位置授權，請手動選擇縣市。', locationUnavailable: '目前無法取得位置，請手動選擇縣市。', locationOutside: '您的位置不在台灣縣市範圍，請手動選擇縣市。', locationNote: '僅在您按下按鈕時定位一次，座標不會儲存或上傳。', googleMaps: 'Google 地圖', mapSearch: '地圖搜尋（位置僅供參考）', appleMaps: 'Apple 地圖', source: '資料來源', emergency: '政府開業登記不代表目前接診、24H 或急診受理；需要醫療協助時請先電話確認。Guardian 不受理緊急通報。',
 allServices: '查看全部服務', 'home-care': '到府照護', 'rescue-shelter': '救援／收容／認養', 'pet-memorial': '寵物生命紀念', 'pet-friendly-shop': '寵物友善店家（臺南、嘉義）', supplies: '寵物用品', training: '寵物訓練', photography: '寵物攝影', adoption: '公益認養',
 sos: '24H 急診醫院', hospital: '動物醫院', 'pet-boarding': '寵物寄宿', 'pet-friendly-stay': '寵物友善住宿', boardingShort: '寵物寄宿', stayShort: '寵物友善住宿', boardingHint: '毛孩自己入住，主人不住。', stayHint: '主人帶毛孩一起住宿。', park: '寵物公園', grooming: '寵物美容', transport: '寵物接送', restaurant: '友善餐廳', lostPet: '毛孩協尋',
}
export type SearchCopy = typeof zh
const en: SearchCopy = {
 rescuePopular: 'Rescue & adoption', rescueHint: 'Search published MOA public shelter records by city and name. These are shelter contacts, not a live list of adoptable animals.',
 homeCareHint: 'In-home care currently shows places with identifiable addresses and cities. Providers without a public business address may be absent. Confirm the actual service area with each provider.',
 title: 'Pet Search Center', intro: 'Find animal hospitals, boarding and pet care in Taiwan by category and area.', placeholder: 'Enter a business, service or park name…',
 keyword: 'Keywords', city: 'Search area', country: 'Country / region', invalidCountry: 'Country / region not available yet', allCities: 'Select a city / county', cityRequired: 'Select a city / county before searching for 24H emergency vets.',
 locationHint: 'Categories include government data and verifiable public notices. Geographic coverage and record types vary; this is not a complete national directory or certification of qualifications or availability.',
 countrySearch: 'Search all Taiwan', countryHint: 'Search Taiwan or a city within the published source coverage. Missing coverage does not mean no services exist. Public notices compiled: 2026-11-30.',
 category: 'Service category', allCategories: 'Select a service category', submit: 'Search', popular: 'Popular searches', results: 'Search results',
 sourcePending: 'An official data source is not connected yet. No business listings are available. Results do not indicate the actual number of local services.',
 empty: '0 results', emptyBody: 'No data matches these filters. Your category and area have not been expanded. You can edit the filters and search again.',
 loading: 'Searching…', error: 'Search is temporarily unavailable. Please try again.', retry: 'Try again', invalid: 'Invalid or unsupported location filters. Select Taiwan, a city / county and a service category, then search again.',
 count: 'results', unknown: 'Not provided', address: 'Address', phone: 'Phone', hours: 'Opening hours', services: 'Services', gps: 'Coordinates', distance: 'Distance', updated: 'Updated',
 contact: 'Contact', navigate: 'Directions', useMyLocation: 'Use my current location', locating: 'Locating…', locationReady: 'City preselected from your location; you can change it.', locationAmbiguous: 'Your position is near a city boundary and the city cannot be determined reliably. Please confirm one of:', locationSuggest: 'Your position may be in one of these cities. Tap one to confirm (nothing is applied automatically):', locationUnreliable: 'The location fix is too imprecise or unavailable. Please choose a city manually.', locationDenied: 'Location permission was not granted. Please choose a city manually.', locationUnavailable: 'Location is unavailable right now. Please choose a city manually.', locationOutside: 'Your location is outside Taiwan’s cities. Please choose a city manually.', locationNote: 'Location is read once, only when you press the button; coordinates are not stored or uploaded.', googleMaps: 'Google Maps', mapSearch: 'Map search (approximate location)', appleMaps: 'Apple Maps', source: 'Source', emergency: 'Government registration does not establish current availability, 24-hour opening or emergency admission. Call before travelling. Guardian does not accept emergency reports.',
 allServices: 'View all services', 'home-care': 'In-home pet care', 'rescue-shelter': 'Rescue / shelters / adoption', 'pet-memorial': 'Pet memorial services', 'pet-friendly-shop': 'Pet-friendly shops (Tainan, Chiayi)', supplies: 'Pet supplies', training: 'Pet training', photography: 'Pet photography', adoption: 'Pet adoption',
 sos: '24H emergency vets', hospital: 'Animal hospitals', 'pet-boarding': 'Pet Boarding / Pet Hotel', 'pet-friendly-stay': 'Pet-friendly Stay / Pet-friendly Accommodation', boardingShort: 'Pet boarding', stayShort: 'Pet-friendly stay', boardingHint: 'Your pet stays; you do not stay on site.', stayHint: 'You and your pet stay together.', park: 'Pet parks', grooming: 'Pet grooming', transport: 'Pet transport', restaurant: 'Pet-friendly dining', lostPet: 'Lost pets',
}
// Reserved locales retain key parity through explicit English fallback, not claimed translations.
export const searchCopy = { 'zh-TW': zh, 'en-US': en, 'ja-JP': en, 'ko-KR': en, 'de-DE': en, 'fr-FR': en, 'es-ES': en } satisfies Record<keyof typeof localeSchema, SearchCopy>
export const searchTranslationStatus = { 'zh-TW': 'complete', 'en-US': 'complete', 'ja-JP': 'fallback', 'ko-KR': 'fallback', 'de-DE': 'fallback', 'fr-FR': 'fallback', 'es-ES': 'fallback' } as const
