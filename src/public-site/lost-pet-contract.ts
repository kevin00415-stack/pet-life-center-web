import { safePublicUrl } from './provider-contract'
export interface LostPetPayload { public_pet_info:string; pet_reference:string; photo_urls:string[]; lost_at:string; country_code:string; location:string; characteristics:string; public_contact:string; last_seen:string; consent_to_publish:true }
export function validLostPet(v:unknown):v is LostPetPayload{
 if(!v||typeof v!=='object'||Array.isArray(v))return false
 const p=v as LostPetPayload
 if(Object.keys(p).sort().join()!==['public_pet_info','pet_reference','photo_urls','lost_at','country_code','location','characteristics','public_contact','last_seen','consent_to_publish'].sort().join())return false
 for(const k of ['public_pet_info','pet_reference','lost_at','country_code','location','characteristics','public_contact','last_seen'] as const)if(typeof p[k]!=='string'||p[k].length>(k==='characteristics'?2000:500)||/[\u0000-\u0008]/.test(p[k]))return false
 return !!p.public_pet_info.trim() && !!p.location.trim() && !!p.characteristics.trim() && !!p.public_contact.trim() && /^[A-Z]{2}$/.test(p.country_code) && Number.isFinite(Date.parse(p.lost_at)) && Date.parse(p.lost_at)<=Date.now() && p.consent_to_publish===true && Array.isArray(p.photo_urls) && p.photo_urls.length<=3 && p.photo_urls.every(safePublicUrl)
}
