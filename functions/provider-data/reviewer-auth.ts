import { remediationPreviewIdentity } from '../shared/preview-identity'
export interface ReviewerAuthEnv {
 /** Server-only JSON registry. Store hashes, never plaintext access tokens. */
 PROVIDER_REVIEWER_REGISTRY?:string;
 PROVIDER_REVIEW_SECRET?:string;
 PROVIDER_WRITES_ENABLED?:string;
 CF_PAGES_BRANCH?:string;
 CF_PAGES_URL?:string;
}
export type ReviewerIdentity={id:string;role:'admin'|'moderator';mode:'registry'|'preview-shared'}
const sha=async(s:string)=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(v=>v.toString(16).padStart(2,'0')).join('')
const equal=(a:string,b:string)=>{let n=a.length^b.length;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^(b.charCodeAt(i)||0);return n===0}
export function canReview(actor:ReviewerIdentity,action:'moderate'|'recover'|'delete'|'restore') {
 return actor.role==='admin'||action==='moderate'
}
export async function authenticateReviewer(c:{request:Request;env:ReviewerAuthEnv}):Promise<ReviewerIdentity|null>{
 const h=c.request.headers.get('Authorization');if(!h?.startsWith('Bearer ')||h.length>256||h.length<39)return null;
 const hash=await sha(h.slice(7)),registry=c.env.PROVIDER_REVIEWER_REGISTRY;
 if(registry!==undefined){
  try{
   const rows:unknown=JSON.parse(registry);if(!Array.isArray(rows)||!rows.length||rows.length>100)return null;
   const ids=new Set<string>(),hashes=new Set<string>();let found:ReviewerIdentity|null=null;
   for(const row of rows){
    if(!row||typeof row!=='object'||Object.keys(row).sort().join()!=='enabled,expires_at,id,role,token_sha256'||typeof row.id!=='string'||! /^[A-Za-z0-9_-]{1,80}$/.test(row.id)||!['admin','moderator'].includes(row.role)||typeof row.enabled!=='boolean'||typeof row.token_sha256!=='string'||! /^[0-9a-f]{64}$/.test(row.token_sha256)||typeof row.expires_at!=='string'||! /^\d{4}-\d{2}-\d{2}T.*Z$/.test(row.expires_at)||!Number.isFinite(Date.parse(row.expires_at))||ids.has(row.id)||hashes.has(row.token_sha256))return null;
    ids.add(row.id);hashes.add(row.token_sha256);
    if(equal(hash,row.token_sha256)&&row.enabled&&Date.parse(row.expires_at)>Date.now())found={id:row.id,role:row.role,mode:'registry'};
   }
   return found;
  }catch{return null}
 }
 // Compatibility for the existing isolated Preview only. Never a production identity.
 const s=c.env.PROVIDER_REVIEW_SECRET,origin=new URL(c.request.url).origin;
 if(c.env.PROVIDER_WRITES_ENABLED!=='true'||(!remediationPreviewIdentity(c.request,c.env)&&(c.env.CF_PAGES_BRANCH!=='homepage-ads-p0-preview'||c.env.CF_PAGES_URL!==origin||!/^https:\/\/[a-z0-9-]+\.pet-life-center-web\.pages\.dev$/.test(origin)))||!s||s.length<32)return null;
 return equal(hash,await sha(s))?{id:'preview-shared-reviewer',role:'moderator',mode:'preview-shared'}:null;
}
