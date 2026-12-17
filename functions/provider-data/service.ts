import { remediationPreviewIdentity } from '../shared/preview-identity'
import { authenticateReviewer } from './reviewer-auth'
import { changePublication } from './publication'
import { searchProviders } from './search'
import { TAIWAN } from './eligibility-sql.mjs'
import type { OwnedProvider } from '../../src/public-site/provider-contract'
import type { ReviewerAuthEnv } from './reviewer-auth'
import type { Database, Value } from './database'
import { validOwnedProvider, normalizeOwnedProvider, reportReasons } from '../../src/public-site/provider-contract'
import { validPlaceId } from '../../src/public-site/places-contract'
import { PUBLIC_COLUMNS, publicProviderById, publicProviderByPlace, publicProviders, validClaimToken, publicationAvailable } from './public-read'
export interface Env extends ReviewerAuthEnv { PROVIDER_DB?:Database; PROVIDER_REVIEW_SECRET?:string; PROVIDER_RATE_SECRET?:string; PROVIDER_WRITES_ENABLED?:string; CF_PAGES_BRANCH?:string; CF_PAGES_URL?:string }
export interface Context {request:Request;env:Env;waitUntil(p:Promise<unknown>):void}
const enc=new TextEncoder()
const now=()=>new Date().toISOString()
const id=()=>crypto.randomUUID()
export const digest=async(s:string)=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s)))].map(v=>v.toString(16).padStart(2,'0')).join('')
export function reply(body:unknown,status=200){return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(status===429?{'Retry-After':'60'}:{})}})}
export function previewWriteAllowed(c:Context){const u=new URL(c.request.url);return c.env.PROVIDER_WRITES_ENABLED==='true' && (remediationPreviewIdentity(c.request,c.env) || c.env.CF_PAGES_BRANCH==='homepage-ads-p0-preview' && c.env.CF_PAGES_URL===u.origin && /^https:\/\/[a-z0-9-]+\.pet-life-center-web\.pages\.dev$/.test(u.origin))}
export const reviewer = authenticateReviewer
export async function body(c:Context):Promise<Record<string,unknown>> {
 const r=c.request; if(r.headers.get('Origin')!==new URL(r.url).origin || r.headers.get('Sec-Fetch-Site')==='cross-site')throw Error('origin')
 if(!r.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))throw Error('input')
 const reader=r.body?.getReader();if(!reader)throw Error('input');let s='',bytes=0;const decoder=new TextDecoder()
 try{for(;;){const x=await reader.read();if(x.done)break;bytes+=x.value.byteLength;if(bytes>24000){await reader.cancel();throw Error('size')}s+=decoder.decode(x.value,{stream:true})}}finally{reader.releaseLock()}
 const b=JSON.parse(s+decoder.decode());if(!b||typeof b!=='object'||Array.isArray(b))throw Error('input');if('owned' in b)b.owned=normalizeOwnedProvider(b.owned);return b
}
export async function limit(c:Context){
 const ip=c.request.headers.get('CF-Connecting-IP'),s=c.env.PROVIDER_RATE_SECRET,db=c.env.PROVIDER_DB
 if(!ip||!s||s.length<32||!db)throw Error('unconfigured')
 const window=Math.floor(Date.now()/60000),key=await crypto.subtle.importKey('raw',enc.encode(s),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const h=[...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(window+':'+ip)))].map(v=>v.toString(16).padStart(2,'0')).join('')
 for(const [k,max] of [[h,5],['global',100]] as const){const row=await db.prepare('INSERT INTO public_submission_limits (key,window,count) VALUES (?,?,1) ON CONFLICT(key,window) DO UPDATE SET count=count+1 RETURNING count').bind(k,window).first<{count:number}>();if(!row)throw Error('unconfigured');if(row.count>max)throw Error('rate')}
 c.waitUntil(db.prepare('DELETE FROM public_submission_limits WHERE window < ?').bind(window-2).run().catch(()=>undefined))
}
const str=(v:unknown,n=500):v is string=>typeof v==='string' && v.trim().length>0 && v.length<=n
const uuid=(v:unknown):v is string=>typeof v==='string' && /^[0-9a-f-]{36}$/.test(v)
export async function handle(c:Context):Promise<Response>{
 const {request:r,env}=c,db=env.PROVIDER_DB?operationDatabase(env.PROVIDER_DB):undefined,u=new URL(r.url),path=u.pathname.replace(/^\/api\/providers\/?/,'').split('/').filter(Boolean)
 if(r.method==='GET' && path.join('/')==='status')return reply({readable:!!db,writable:!!db && previewWriteAllowed(c) && (env.PROVIDER_RATE_SECRET?.length??0)>=32});
 if(!db)return reply({error:'provider_data_unavailable'},503)
 try{
 if(r.method==='GET' && path[0]!=='review'){
 if(path.length===1 && path[0]==='search')return reply({records:await searchProviders(db,u)})
 if(path.length===2 && uuid(path[0]) && path[1]==='mine'){
 // Owner-token read: the owner can always see their own (even unpublished) record; nothing else is exposed.
 const token=r.headers.get('Authorization')?.replace(/^Bearer /,'');if(!token||token.length>256)return reply({error:'unauthorized'},401)
 const claim=await validClaimToken(db,path[0],await digest(token));if(!claim)return reply({error:'unauthorized'},401)
 const row=await db.prepare(`SELECT ${PUBLIC_COLUMNS.join(',')},latitude,longitude FROM providers WHERE id=?`).bind(path[0]).first<Record<string,unknown>>();
 const pending=await db.prepare('SELECT proposed_fields FROM provider_claims WHERE id=?').bind(claim.id).first<{proposed_fields:string}>();let owned:unknown;try{owned=normalizeOwnedProvider(JSON.parse(pending?.proposed_fields??'null'))}catch{}
 return row?reply({provider:{...row,...(validOwnedProvider(owned)?{latitude:owned.latitude,longitude:owned.longitude}:{})}}):reply({error:'not_found'},404)
 }
 if(path.length>1)return reply({error:'not_found'},404)
 // Public readers: one eligibility rule (public-read.ts), fail-closed. Unverified/unpublished/withdrawn/suspended/expired are never returned.
 if(path.length===1){if(!uuid(path[0]))return reply({error:'not_found'},404);const row=await publicProviderById(db,path[0]);return row?reply({provider:row}):reply({error:'not_found'},404)}
 const place=u.searchParams.get('place_id');if(place){if(!validPlaceId(place))return reply({error:'invalid_input'},400);return reply({provider:await publicProviderByPlace(db,place)})}
 const country=u.searchParams.get('country')??'TW';if(!/^[A-Z]{2}$/.test(country))return reply({error:'invalid_country'},400)
 return reply({providers:await publicProviders(db,country)})
 }
 if(!previewWriteAllowed(c))return reply({error:'writes_not_configured'},503)
 if(path[0]==='review'){
 const actor=await reviewer(c);if(!actor)return reply({error:'unauthorized'},401)
 if(r.method==='GET'){return reply({claims:(await db.prepare("SELECT id,provider_id,contact_name,contact_email,contact_phone,official_url,proposed_fields,status,created_at FROM provider_claims WHERE status='pending' ORDER BY created_at LIMIT 100").all()).results,reports:(await db.prepare("SELECT * FROM provider_reports WHERE status='pending' ORDER BY created_at LIMIT 100").all()).results,providers:(await db.prepare("SELECT p.*,(SELECT proposed_fields FROM provider_claims c WHERE c.provider_id=p.id AND c.status='verified') AS owner_proposed_fields FROM providers p WHERE name_owned IS NOT NULL ORDER BY updated_at DESC LIMIT 100").all()).results})}
 if(r.method!=='POST')return reply({error:'method_not_allowed'},405)
 const b=await body(c);if(!uuid(b.id)||!str(b.evidence,2000))return reply({error:'invalid_input'},400)
 if(b.kind==='publication')return reply(await changePublication(db,actor.id,b))
 if(!['verified','rejected'].includes(String(b.decision)))return reply({error:'invalid_input'},400)
 if(b.kind==='provider'){
 if(!validOwnedProvider(b.owned)||!Number.isInteger(b.version)||b.decision!=='verified')return reply({error:'invalid_input'},400)
 const p=await db.prepare('SELECT * FROM providers WHERE id=?').bind(b.id).first<Record<string,Value>>();if(!p||p.version!==b.version)return reply({error:'conflict'},409)
 const reviewed=await reviewedOwned(db,b.owned,b.coordinate_confirmed===true),at=now(),fields=Object.entries(reviewed).map(([k,v])=>[k,typeof v==='boolean'?Number(v):Array.isArray(v)?JSON.stringify(v):v] as [string,Value])
 const results=await db.batch([db.prepare(`UPDATE providers SET ${fields.map(([k])=>k+'=?').join(',')},verification_status='verified',verified_at=?,verification_expires_at=?,version=version+1,updated_at=? WHERE id=? AND version=?`).bind(...fields.map(([,v])=>v),at,new Date(Date.now()+30*86400000).toISOString(),at,b.id,Number(b.version)),db.prepare("INSERT INTO provider_verifications (id,provider_id,actor_id,action,source_kind,evidence,before_json,after_json,created_at) SELECT ?,?,?,'official_correction','official',?,?,?,? WHERE EXISTS(SELECT 1 FROM providers WHERE id=? AND version=? AND updated_at=?)").bind(id(),b.id,actor.id,b.evidence,JSON.stringify(p),JSON.stringify(b.owned),at,b.id,Number(b.version)+1,at),...hoursSql(db,b.id,b.owned.opening_hours_owned,Number(b.version)+1,at),db.prepare("UPDATE provider_claims SET proposed_fields=?,updated_at=? WHERE provider_id=? AND status='verified' AND EXISTS(SELECT 1 FROM providers WHERE id=? AND version=? AND updated_at=?)").bind(JSON.stringify(b.owned),at,b.id,b.id,Number(b.version)+1,at)])
 return results[0].meta.changes?reply({status:'verified'}):reply({error:'conflict'},409)
 }
 if(b.kind==='claim'){
 const claim=await db.prepare("SELECT * FROM provider_claims WHERE id=? AND status='pending'").bind(b.id).first<{provider_id:string;proposed_fields:string}>();if(!claim)return reply({error:'conflict'},409)
 const p=await db.prepare('SELECT * FROM providers WHERE id=?').bind(claim.provider_id).first<Record<string,Value>>();if(!p)return reply({error:'not_found'},404)
 const owned:unknown=normalizeOwnedProvider(JSON.parse(claim.proposed_fields));if(!validOwnedProvider(owned))return reply({error:'invalid_stored_data'},409)
 const at=now(),audit=id(),token=crypto.randomUUID()+crypto.randomUUID(),hash=await digest(token),approved=b.decision==='verified'
 const reviewed=await reviewedOwned(db,owned,b.coordinate_confirmed===true),fields=Object.entries(reviewed).map(([k,v])=>[k,typeof v==='boolean'?Number(v):Array.isArray(v)?JSON.stringify(v):v] as [string,Value])
 const updates=approved?fields:[]
 const statements=[db.prepare(`UPDATE providers SET ${updates.map(([k])=>k+'=?,').join('')}claim_status=CASE WHEN EXISTS(SELECT 1 FROM provider_claims pc WHERE pc.provider_id=providers.id AND pc.status='verified') THEN 'verified' ELSE ? END,verification_status=?,verified_at=?,verification_expires_at=?,version=version+1,updated_at=? WHERE id=? AND version=? AND EXISTS(SELECT 1 FROM provider_claims WHERE id=? AND status='pending')`).bind(...updates.map(([,v])=>v),String(b.decision),approved?'verified':String(p.verification_status),approved?at:p.verified_at,approved?new Date(Date.now()+30*86400000).toISOString():p.verification_expires_at,at,claim.provider_id,p.version,b.id),db.prepare("UPDATE provider_claims SET status=?,owner_token_hash=?,token_expires_at=?,reviewed_at=?,reviewer_id=?,updated_at=? WHERE id=? AND status='pending' AND EXISTS(SELECT 1 FROM providers WHERE id=? AND version=? AND updated_at=?)").bind(String(b.decision),approved?hash:null,approved?new Date(Date.now()+90*86400000).toISOString():null,at,actor.id,at,b.id,claim.provider_id,Number(p.version)+1,at),db.prepare("INSERT INTO provider_verifications (id,provider_id,actor_id,action,source_kind,evidence,before_json,after_json,created_at) SELECT ?,?,?,'claim_review','official',?,?,?,? WHERE EXISTS(SELECT 1 FROM provider_claims WHERE id=? AND reviewed_at=?)").bind(audit,claim.provider_id,actor.id,b.evidence,JSON.stringify(p),JSON.stringify(approved?owned:null),at,b.id,at)]
 if(approved)statements.push(...hoursSql(db,claim.provider_id,owned.opening_hours_owned,Number(p.version)+1,at));
 const result=await db.batch(statements);if(!result[0].meta.changes)return reply({error:'conflict'},409)
 return reply({status:b.decision,...(approved?{owner_token:token,delivery:'Deliver privately only after verifying the contact. Token shown once; do not put it in a URL.'}:{})})
 }
 if(b.kind==='report'){
 const report=await db.prepare("SELECT provider_id FROM provider_reports WHERE id=? AND status='pending'").bind(b.id).first<{provider_id:string}>();if(!report)return reply({error:'conflict'},409)
 const at=now(),results=await db.batch([db.prepare("UPDATE provider_reports SET status=?,reviewed_at=?,reviewer_id=? WHERE id=? AND status='pending'").bind(b.decision==='verified'?'accepted':'rejected',at,actor.id,b.id),db.prepare("INSERT INTO provider_verifications (id,provider_id,actor_id,action,source_kind,evidence,created_at) SELECT ?,?,?,'report_review','report_review',?,? WHERE EXISTS(SELECT 1 FROM provider_reports WHERE id=? AND reviewed_at=?)").bind(id(),report.provider_id,actor.id,b.evidence,at,b.id,at)])
 return results[0].meta.changes?reply({status:'reviewed',official_fields_changed:false}):reply({error:'conflict'},409)
 }return reply({error:'invalid_input'},400)
 }
 if(r.method!=='POST')return reply({error:'method_not_allowed'},405)
 await limit(c);const b=await body(c),at=now()
 if(path.length===1 && path[0]==='claims'){
 if((b.place_id!==undefined&&!validPlaceId(String(b.place_id)))||!validOwnedProvider(b.owned)||!str(b.contact_name,100)||!str(b.contact_email,254)||!/^\S+@\S+\.\S+$/.test(b.contact_email)||!str(b.contact_phone,80)||b.ownership_confirmed!==true)return reply({error:'invalid_input'},400)
 const p=b.owned,self=b.place_id===undefined;if(self&&!await publicationAvailable(db))return reply({error:'publication_unavailable'},503)
 if(p.latitude!==null&&(p.country_code!=='TW'||p.latitude<TAIWAN.latMin||p.latitude>TAIWAN.latMax||p.longitude!<TAIWAN.lngMin||p.longitude!>TAIWAN.lngMax))return reply({error:'invalid_input'},400)
 const existing=self?null:await db.prepare("SELECT provider_id FROM provider_source_refs WHERE source='google_place_id' AND source_id=?").bind(String(b.place_id)).first<{provider_id:string}>(),provider=existing?.provider_id??id(),claim=id()
 const statements=[];if(!existing){statements.push(db.prepare(`INSERT INTO providers (id,country_code,timezone,locale,category,claim_status,created_at,updated_at${self?',origin':''}) VALUES (?,?,?,?,?,'pending',?,?${self?",'self-registered'":''})`).bind(provider,p.country_code,p.timezone,p.locale,p.category,at,at));if(!self)statements.push(db.prepare("INSERT INTO provider_source_refs (id,provider_id,source,source_id,first_seen,last_seen) VALUES (?,?,'google_place_id',?,?,?)").bind(id(),provider,String(b.place_id),at,at))}
 statements.push(db.prepare("INSERT INTO provider_claims (id,provider_id,contact_name,contact_email,contact_phone,official_url,proposed_fields,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(claim,provider,b.contact_name,b.contact_email,b.contact_phone,p.website_owned,JSON.stringify(p),at,at));await db.batch(statements)
 return reply({id:claim,provider_id:provider,status:'pending'},202)
 }
 if(path.length===1 && path[0]==='reports'){
 if(!validPlaceId(String(b.place_id))||!reportReasons.includes(b.reason as typeof reportReasons[number])||!str(b.details,2000)||!str(b.country_code,2)||!/^[A-Z]{2}$/.test(b.country_code))return reply({error:'invalid_input'},400)
 const existing=await db.prepare("SELECT provider_id FROM provider_source_refs WHERE source='google_place_id' AND source_id=?").bind(String(b.place_id)).first<{provider_id:string}>(),provider=existing?.provider_id??id(),report=id(),statements=[]
 if(!existing){statements.push(db.prepare("INSERT INTO providers (id,country_code,timezone,locale,category,created_at,updated_at) VALUES (?,?,'Etc/UTC','und','other',?,?)").bind(provider,b.country_code,at,at));statements.push(db.prepare("INSERT INTO provider_source_refs (id,provider_id,source,source_id,first_seen,last_seen) VALUES (?,?,'google_place_id',?,?,?)").bind(id(),provider,String(b.place_id),at,at))}
 statements.push(db.prepare('INSERT INTO provider_reports (id,provider_id,reason,details,created_at) VALUES (?,?,?,?,?)').bind(report,provider,String(b.reason),b.details,at));await db.batch(statements);return reply({id:report,status:'pending'},202)
 }
 if(path.length===2 && uuid(path[0]) && path[1]==='reports'){
 if(!reportReasons.includes(b.reason as typeof reportReasons[number])||!str(b.details,2000))return reply({error:'invalid_input'},400)
 const p=await db.prepare('SELECT id FROM providers WHERE id=?').bind(path[0]).first();if(!p)return reply({error:'not_found'},404)
 const report=id();await db.prepare('INSERT INTO provider_reports (id,provider_id,reason,details,created_at) VALUES (?,?,?,?,?)').bind(report,path[0],String(b.reason),b.details,at).run();return reply({id:report,status:'pending'},202)
 }
 if(path.length===2 && uuid(path[0]) && path[1]==='updates'){
 const token=r.headers.get('Authorization')?.replace(/^Bearer /,'');if(!token||token.length>256)return reply({error:'unauthorized'},401)
 const claim=await validClaimToken(db,path[0],await digest(token));if(!claim)return reply({error:'unauthorized'},401)
 if(!validOwnedProvider(b.owned)||!Number.isInteger(b.version)||!str(b.evidence,2000))return reply({error:'invalid_input'},400)
 const p=await db.prepare('SELECT * FROM providers WHERE id=?').bind(path[0]).first<Record<string,Value>>();if(!p||p.version!==b.version)return reply({error:'conflict'},409)
 const pending=await reviewedOwned(db,b.owned,false),fields=Object.entries(pending).map(([k,v])=>[k,typeof v==='boolean'?Number(v):Array.isArray(v)?JSON.stringify(v):v] as [string,Value])
 const result=await db.batch([db.prepare(`UPDATE providers SET ${fields.map(([k])=>k+'=?').join(',')},verification_status='unverified',verified_at=NULL,verification_expires_at=NULL,version=version+1,updated_at=? WHERE id=? AND version=?`).bind(...fields.map(([,v])=>v),at,path[0],Number(b.version)),db.prepare("INSERT INTO provider_verifications (id,provider_id,actor_id,action,source_kind,evidence,before_json,after_json,created_at) SELECT ?,?,?,'owner_update','owner',?,?,?,? WHERE EXISTS(SELECT 1 FROM providers WHERE id=? AND version=? AND updated_at=?)").bind(id(),path[0],claim.id,b.evidence,JSON.stringify(p),JSON.stringify(b.owned),at,path[0],Number(b.version)+1,at),...hoursSql(db,path[0],b.owned.opening_hours_owned,Number(b.version)+1,at),db.prepare("UPDATE provider_claims SET proposed_fields=?,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM providers WHERE id=? AND version=? AND updated_at=?)").bind(JSON.stringify(b.owned),at,claim.id,path[0],Number(b.version)+1,at)])
 return result[0].meta.changes?reply({status:'updated',verification_status:'unverified',version:Number(b.version)+1}):reply({error:'conflict'},409)
 }
 return reply({error:'not_found'},404)
 }catch(e){const m=e instanceof Error?e.message:'';return reply({error:m==='rate'?'rate_limited':m==='conflict'?'conflict':['origin','input','size'].includes(m)?'invalid_request':'service_unavailable'},m==='rate'?429:m==='conflict'?409:m==='origin'?403:['input','size'].includes(m)||e instanceof SyntaxError?400:503)}
}

async function reviewedOwned(db:Database,owned:OwnedProvider,confirmed:boolean){
 const lat=owned.latitude,lng=owned.longitude,available=await publicationAvailable(db)
 if(lat!==null&&(owned.country_code!=='TW'||lat<TAIWAN.latMin||lat>TAIWAN.latMax||lng!<TAIWAN.lngMin||lng!>TAIWAN.lngMax))throw Error('input')
 const trusted=confirmed&&lat!==null&&available
 return {...owned,latitude:trusted?lat:null,longitude:trusted?lng:null,...(available?{coordinate_source:trusted?'merchant-confirmed':null,coordinate_confirmed_at:trusted?now():null}:{})}
}

function hoursSql(db:Database,provider:string,hours:{day:number;open:number;close:number}[],version:number,at:string){
 return [db.prepare('DELETE FROM provider_hours WHERE provider_id=? AND EXISTS(SELECT 1 FROM providers WHERE id=? AND version=? AND updated_at=?)').bind(provider,provider,version,at),...hours.map(h=>db.prepare('INSERT INTO provider_hours (id,provider_id,day_of_week,opens_minute,closes_minute) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM providers WHERE id=? AND version=? AND updated_at=?)').bind(id(),provider,h.day,h.open,h.close,provider,version,at))]
}

// Every write has a unique operation marker. Conditional audit/hour writes cannot
// attach to a concurrent request that happened to use the same millisecond timestamp.
export function operationDatabase(database:Database):Database {
 const event=crypto.randomUUID()
 return {prepare(sql:string){
  if(/^UPDATE (providers|provider_claims|provider_reports|lost_pet_cases) SET /.test(sql))sql=sql.replace(' SET ',` SET event_id='${event}',`)
  sql=sql.replace(/AND updated_at=\?/g,`AND updated_at=? AND event_id='${event}'`)
  sql=sql.replace(/AND reviewed_at=\?/g,`AND reviewed_at=? AND event_id='${event}'`)
  return database.prepare(sql)
 },batch:statements=>database.batch(statements)}
}

