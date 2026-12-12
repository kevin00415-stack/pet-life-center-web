import { isBlankText, strictUtc } from '../../functions/provider-data/eligibility-sql.mjs'
import { taiwanDistricts } from './taiwan-districts'
// The server accepts only explicitly supplied owned fields, never a Places response object.
export const reportReasons = ['not_24h','no_night_emergency','phone','address','closed','temporary_closed','other'] as const
export interface OwnedProvider {
 country_code: string; admin_level_1: string; admin_level_2: string; city: string; district: string; postal_code: string;
 latitude: number|null; longitude: number|null; timezone: string; locale: string; category: string;
 name_owned: string; phone_owned: string; address_owned: string; website_owned: string;
 is_24h: boolean|null; emergency_status: 'unknown'|'available'|'unavailable'|'conditional';
 emergency_available: boolean|null; emergency_rule: string; temporary_closed: boolean;
 opening_hours_owned: {day: number; open: number; close: number}[];
}
const categories = ['hospital','grooming','pet-supplies','pet-boarding','pet-friendly-stay','rescue-shelter','park','other']
const text = (v: unknown,n=300): v is string => typeof v==='string' && v.length<=n && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)
export function safePublicUrl(v: unknown) {
 if(!text(v,2048))return false
 try {const u=new URL(v); return u.protocol==='https:' && !u.username && !u.password && !u.port && !/^(localhost|(?:[0-9]+\.){3}[0-9]+$|\[)/i.test(u.hostname) && !/\.(localhost|local|internal)$/i.test(u.hostname) && u.hostname.includes('.')}catch{return false}
}
/**
 * Server-side administrative-area check (Taiwan). City must be one of the 22 special municipalities / counties / cities and the district must
 * belong to THAT city; empty strings stay allowed (area not supplied). Exact official spelling (臺, not 台) is required: no fuzzy matching.
 * Returns the reason code, or null when valid. Other countries are not checked here.
 */
export function adminAreaError(p: Pick<OwnedProvider,'country_code'|'admin_level_1'|'admin_level_2'|'city'|'district'>): 'unknown_city'|'city_mismatch'|'district_without_city'|'wrong_district'|'district_mismatch'|null {
 if(p.country_code!=='TW')return null
 const cities=[p.admin_level_1,p.city].filter(v=>v!=='')
 for(const c of cities)if(!Object.prototype.hasOwnProperty.call(taiwanDistricts,c))return 'unknown_city'
 if(cities.length===2&&cities[0]!==cities[1])return 'city_mismatch'
 const districts=[p.admin_level_2,p.district].filter(v=>v!=='')
 if(districts.length&&!cities.length)return 'district_without_city'
 for(const d of districts)if(!taiwanDistricts[cities[0]].includes(d))return 'wrong_district'
 if(districts.length===2&&districts[0]!==districts[1])return 'district_mismatch'
 return null
}
export function normalizeOwnedProvider(value: unknown): unknown {
 if(!value || typeof value!=='object' || Array.isArray(value))return value
 const p={...value} as Record<string,unknown>
 if(p.country_code==='TW')for(const key of ['admin_level_1','admin_level_2','city','district'])if(typeof p[key]==='string')p[key]=p[key].replaceAll('台','臺')
 return p
}
export function validOwnedProvider(v: unknown): v is OwnedProvider {
 if(!v || typeof v!=='object' || Array.isArray(v))return false
 const p=v as OwnedProvider
 const keys=['country_code','admin_level_1','admin_level_2','city','district','postal_code','latitude','longitude','timezone','locale','category','name_owned','phone_owned','address_owned','website_owned','is_24h','emergency_status','emergency_available','emergency_rule','temporary_closed','opening_hours_owned']
 if(Object.keys(p).sort().join()!==keys.sort().join())return false
 if(!/^[A-Z]{2}$/.test(p.country_code)||!text(p.locale,35)||!text(p.timezone,100)||!categories.includes(p.category))return false
 try {new Intl.DateTimeFormat(p.locale,{timeZone:p.timezone}).format()}catch{return false}
 for(const k of ['admin_level_1','admin_level_2','city','district','postal_code','name_owned','phone_owned','address_owned','emergency_rule'] as const)if(!text(p[k],k==='emergency_rule'?1500:300))return false
 if(isBlankText(p.name_owned) || adminAreaError(p)!==null || (p.website_owned!=='' && !safePublicUrl(p.website_owned)))return false
 if(!(p.latitude===null || typeof p.latitude==='number' && Number.isFinite(p.latitude) && Math.abs(p.latitude)<=90) || !(p.longitude===null || typeof p.longitude==='number' && Number.isFinite(p.longitude) && Math.abs(p.longitude)<=180))return false
 if((p.latitude===null)!==(p.longitude===null))return false
 if(![true,false,null].includes(p.is_24h)||![true,false,null].includes(p.emergency_available)||typeof p.temporary_closed!=='boolean'||!['unknown','available','unavailable','conditional'].includes(p.emergency_status))return false
 if(p.emergency_status==='conditional' && !p.emergency_rule.trim())return false
 if(p.emergency_status==='available' && p.emergency_available!==true || p.emergency_status==='unavailable' && p.emergency_available!==false)return false
 if(!Array.isArray(p.opening_hours_owned)||p.opening_hours_owned.length>28)return false
 const hours=[...p.opening_hours_owned].sort((a,b)=>a.day-b.day||a.open-b.open)
 for(let i=0;i<hours.length;i++){const h=hours[i]; if(!h||Object.keys(h).sort().join()!=='close,day,open'||![h.day,h.open,h.close].every(Number.isInteger)||h.day<0||h.day>6||h.open<0||h.open>=1440||h.close<=h.open||h.close>1440)return false; if(i&&hours[i-1].day===h.day&&hours[i-1].close>h.open)return false}
 if(p.is_24h===true && (hours.length!==7 || hours.some(h=>h.open!==0||h.close!==1440)))return false
 return true
}
export const blankOwnedProvider = (): OwnedProvider => ({country_code:'TW',admin_level_1:'',admin_level_2:'',city:'',district:'',postal_code:'',latitude:null,longitude:null,timezone:'Asia/Taipei',locale:'zh-TW',category:'hospital',name_owned:'',phone_owned:'',address_owned:'',website_owned:'',is_24h:null,emergency_status:'unknown',emergency_available:null,emergency_rule:'',temporary_closed:false,opening_hours_owned:[]})
export function medicalVerificationCurrent(p: {verified_at?:string|null;verification_expires_at?:string|null;verification_status?:string;temporary_closed?:boolean|number},now=Date.now()) {
 return p.verification_status==='verified' && !p.temporary_closed && strictUtc(p.verified_at)!==null && strictUtc(p.verified_at)!<=now && (strictUtc(p.verification_expires_at)??-Infinity)>now
}
