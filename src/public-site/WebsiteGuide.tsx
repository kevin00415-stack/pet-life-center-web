import type { LiveLocale, RouteKey } from './routes'
import { internalHref } from './routes'
import { copy } from './copy'
export function WebsiteGuide({locale}:{locale:LiveLocale}){
 const en=locale==='en-US'
 const steps:[string,string,RouteKey][] = en?[
 ['Find a service','Choose a service category and search area, then run the public search. No account is required. Boarding means the owner does not stay; pet-friendly accommodation means the owner travels with the pet.','search'],
 ['Check medical availability','Read the clinic details and opening hours. 24-hour opening does not guarantee emergency admission; call the clinic before travelling. This website does not receive emergency dispatch requests.','services'],
 ['Explore Guardian and downloads','Read the product introduction and check the release-status page. Store buttons stay disabled until official store URLs are confirmed. This website does not read your personal App records.','download'],
 ['Claim a clinic or correct a record','Open a search result’s detail page and use the claim or error-report entry. Claims require official review; reports cannot directly change public verified information. Keep any maintenance token private.','search'],
 ['Publish and manage a lost-pet case','Open Lost pets, submit information you have permission to publish and save your private management code. Publication and sightings require review. Mark the case found to hide public contact details. Contact government, police or shelters yourself when needed.','lostPet'],
 ['Contact support','Use the official contact channel for website feedback and accessibility problems. Do not email private tokens or sensitive records.','support'],
 ]:[
 ['尋找毛孩服務','選擇服務分類與搜尋範圍後提交搜尋，不需登入。寵物寄宿是主人不入住；寵物友善住宿是主人帶毛孩同行。','search'],
 ['確認醫療可用狀態','查看院所詳情與營業時間。24 小時營業不等於一定受理急診，出發前請先致電院所；本網站不受理急救派遣通報。','services'],
 ['了解 Guardian 與下載狀態','先看產品介紹，再查看上架進度。正式商店網址尚未確認時，下載按鈕保持停用；官網不讀取您在 App 裡的個人紀錄。','download'],
 ['認領院所或回報錯誤','從搜尋結果進入詳情，使用認領或回報入口。認領須經官方審核，回報不會直接更改正式驗證資訊。取得的維護金鑰請私密保存。','search'],
 ['建立與管理協尋案件','進入協尋頁，填寫有權公開的資訊並保存私密管理金鑰。案件與目擊資訊須審核；找到毛孩後可結案並隱藏公開聯絡資訊。需要通報時，請自行聯絡政府、警方或收容所。','lostPet'],
 ['聯絡支援','官網建議與無障礙問題可使用正式聯絡窗口。請勿寄送私密金鑰或敏感紀錄。','support'],
 ]
 return <article className="product-page w2-section"><h1>{copy[locale].pages.guide.title}</h1><p>{en?'A guide to the website and Guardian release information. Available submission features follow the current service configuration.':'官網使用與 Guardian 發布資訊指南；提交功能依目前服務開放狀態為準。'}</p><ol>{steps.map(([title,body,route])=><li className="product-panel" key={title}><h2>{title}</h2><p>{body}</p><a href={internalHref(route,locale)}>{copy[locale].pages[route].title}</a></li>)}</ol></article>
}
