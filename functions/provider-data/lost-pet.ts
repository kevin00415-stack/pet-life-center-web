import type { Context } from './service'
import { reply, previewWriteAllowed, reviewer, body, limit, digest, operationDatabase } from './service'
import { validLostPet } from '../../src/public-site/lost-pet-contract'
const id=()=>crypto.randomUUID(),now=()=>new Date().toISOString()
const uuid=(s:unknown):s is string=>typeof s==='string'&&/^[0-9a-f-]{36}$/.test(s)
const text=(s:unknown,n=2000):s is string=>typeof s==='string'&&s.trim().length>0&&s.length<=n
export async function lostPet(c:Context):Promise<Response>{
 const r=c.request,db=c.env.PROVIDER_DB?operationDatabase(c.env.PROVIDER_DB):undefined,u=new URL(r.url),parts=u.pathname.replace(/^\/api\/lost-pet\/?/,'').split('/').filter(Boolean)
 if(!db)return reply({error:'lost_pet_unavailable'},503)
 try{
 if(r.method==='GET'&&parts[0]!=='review'&&parts[1]!=='manage'){
 if(parts.length>1)return reply({error:'not_found'},404)
 const rows=parts.length?(uuid(parts[0])?(await db.prepare("SELECT id,public_payload,status,version,updated_at FROM lost_pet_cases WHERE id=? AND status IN ('published','resolved')").bind(parts[0]).all()).results:[]):(await db.prepare("SELECT id,public_payload,status,version,updated_at FROM lost_pet_cases WHERE country_code=? AND status IN ('published','resolved') ORDER BY updated_at DESC,id LIMIT 100").bind(u.searchParams.get('country')??'TW').all()).results
 const cases=rows.map((row:any)=>{const data=JSON.parse(row.public_payload);if(row.status==='resolved'){data.public_contact='';data.last_seen=''}return {...data,id:row.id,status:row.status,version:row.version,updated_at:row.updated_at}})
 return parts.length?(cases.length?reply({case:cases[0]}):reply({error:'not_found'},404)):reply({cases})
 }
 if(!previewWriteAllowed(c))return reply({error:'writes_not_configured'},503)
 if(parts[0]==='review'){
 const actor=await reviewer(c);if(!actor)return reply({error:'unauthorized'},401)
 if(r.method==='GET')return reply({cases:(await db.prepare("SELECT id,pending_payload,status,version,created_at FROM lost_pet_cases WHERE pending_payload IS NOT NULL ORDER BY created_at LIMIT 100").all()).results})
 if(r.method!=='POST')return reply({error:'method_not_allowed'},405)
 const b=await body(c);if(!uuid(b.id)||!Number.isInteger(b.version)||!text(b.evidence)||!['approve','reject'].includes(String(b.decision)))return reply({error:'invalid_input'},400)
 const at=now(),approved=b.decision==='approve',result=await db.batch([db.prepare(`UPDATE lost_pet_cases SET public_payload=CASE WHEN ? THEN pending_payload ELSE public_payload END,country_code=CASE WHEN ? THEN json_extract(pending_payload,'$.country_code') ELSE country_code END,pending_payload=NULL,status=CASE WHEN ? THEN 'published' WHEN public_payload IS NULL THEN 'rejected' ELSE status END,version=version+1,reviewed_at=?,updated_at=? WHERE id=? AND version=? AND pending_payload IS NOT NULL AND status<>'resolved'`).bind(Number(approved),Number(approved),Number(approved),at,at,b.id,Number(b.version)),db.prepare("INSERT INTO lost_pet_audit (id,case_id,actor,action,evidence,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM lost_pet_cases WHERE id=? AND version=? AND reviewed_at=?)").bind(id(),b.id,actor.id,String(b.decision),b.evidence,at,b.id,Number(b.version)+1,at)])
 return result[0].meta.changes?reply({status:'reviewed'}):reply({error:'conflict'},409)
 }
 if(parts.length===0&&r.method==='POST'){
 await limit(c);const b=await body(c);if(!validLostPet(b))return reply({error:'invalid_input'},400)
 const token=id()+id(),caseId=id(),at=now();await db.batch([db.prepare('INSERT INTO lost_pet_cases (id,owner_token_hash,pending_payload,country_code,created_at,updated_at) VALUES (?,?,?,?,?,?)').bind(caseId,await digest(token),JSON.stringify(b),b.country_code,at,at),db.prepare("INSERT INTO lost_pet_audit (id,case_id,actor,action,evidence,created_at) VALUES (?,?,'owner','create','explicit_public_consent',?)").bind(id(),caseId,at)])
 return reply({id:caseId,status:'pending',version:1,owner_token:token},202)
 }
 if(parts.length!==2||!uuid(parts[0]))return reply({error:'not_found'},404)
 const caseId=parts[0],at=now()
 if(parts[1]==='sightings'&&r.method==='POST'){
 await limit(c);const b=await body(c);if(!text(b.location,500)||!text(b.seen_at,100)||!Number.isFinite(Date.parse(b.seen_at))||Date.parse(b.seen_at)>Date.now()||!text(b.details))return reply({error:'invalid_input'},400)
 const sighting=id(),result=await db.prepare("INSERT INTO lost_pet_sightings (id,case_id,sighting_payload,created_at) SELECT ?,id,?,? FROM lost_pet_cases WHERE id=? AND status='published'").bind(sighting,JSON.stringify({location:b.location,seen_at:b.seen_at,details:b.details}),at,caseId).run()
 return result.meta.changes?reply({id:sighting,status:'pending'},202):reply({error:'not_found'},404)
 }
 const token=r.headers.get('Authorization')?.replace(/^Bearer /,'');if(!token||token.length>256)return reply({error:'unauthorized'},401)
 const row=await db.prepare('SELECT id,public_payload,pending_payload,status,version FROM lost_pet_cases WHERE id=? AND owner_token_hash=?').bind(caseId,await digest(token)).first<any>();if(!row)return reply({error:'unauthorized'},401)
 if(parts[1]==='manage'&&r.method==='GET')return reply({case:row,sightings:(await db.prepare("SELECT id,sighting_payload,created_at FROM lost_pet_sightings WHERE case_id=? AND status='pending' ORDER BY created_at LIMIT 100").bind(caseId).all()).results})
 if(parts[1]!=='manage'||r.method!=='POST')return reply({error:'method_not_allowed'},405)
 const b=await body(c);if(b.version!==row.version)return reply({error:'conflict'},409)
 const statements=[]
 if(b.action==='resolve')statements.push(db.prepare("UPDATE lost_pet_cases SET status='resolved',pending_payload=NULL,version=version+1,updated_at=? WHERE id=? AND version=? AND status='published'").bind(at,caseId,row.version))
 else if(b.action==='update'){
 if(row.status==='resolved'||!validLostPet(b.payload))return reply({error:'invalid_input'},400)
 statements.push(db.prepare('UPDATE lost_pet_cases SET pending_payload=?,version=version+1,updated_at=? WHERE id=? AND version=?').bind(JSON.stringify(b.payload),at,caseId,row.version))
 }else if(b.action==='sighting'){
 if(row.status!=='published'||!uuid(b.sighting_id)||!['accepted','rejected'].includes(String(b.decision)))return reply({error:'invalid_input'},400)
 const sighting=await db.prepare("SELECT sighting_payload FROM lost_pet_sightings WHERE id=? AND case_id=? AND status='pending'").bind(b.sighting_id,caseId).first<{sighting_payload:string}>();if(!sighting)return reply({error:'conflict'},409)
 const sight=JSON.parse(sighting.sighting_payload),payload=JSON.parse(row.public_payload)
 if(b.decision==='accepted'){payload.last_seen=sight.seen_at+' · '+sight.location}
 statements.push(db.prepare('UPDATE lost_pet_cases SET pending_payload=CASE WHEN ? THEN ? ELSE pending_payload END,version=version+1,updated_at=? WHERE id=? AND version=?').bind(Number(b.decision==='accepted'),JSON.stringify(payload),at,caseId,row.version))
 statements.push(db.prepare("UPDATE lost_pet_sightings SET status=?,reviewed_at=? WHERE id=? AND case_id=? AND status='pending' AND EXISTS(SELECT 1 FROM lost_pet_cases WHERE id=? AND version=? AND updated_at=?)").bind(String(b.decision),at,b.sighting_id,caseId,caseId,row.version+1,at))
 }else return reply({error:'invalid_input'},400)
 statements.push(db.prepare("INSERT INTO lost_pet_audit (id,case_id,actor,action,evidence,created_at) SELECT ?,?,'owner',?,'owner_authenticated',? WHERE EXISTS(SELECT 1 FROM lost_pet_cases WHERE id=? AND version=? AND updated_at=?)").bind(id(),caseId,String(b.action),at,caseId,row.version+1,at))
 const result=await db.batch(statements);return result[0].meta.changes?reply({status:'saved',version:row.version+1}):reply({error:'conflict'},409)
 }catch(e){const m=e instanceof Error?e.message:'';return reply({error:m==='rate'?'rate_limited':['origin','input','size'].includes(m)?'invalid_request':'service_unavailable'},m==='rate'?429:m==='origin'?403:['input','size'].includes(m)||e instanceof SyntaxError?400:503)}
}
