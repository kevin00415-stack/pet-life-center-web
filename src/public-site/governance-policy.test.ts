import { describe,test,expect } from 'vitest'
import {authenticateReviewer,canReview} from '../../functions/provider-data/reviewer-auth'
import {governancePolicy,governanceBlockers,retentionDecision} from './governance-policy'
const token='x'.repeat(64)
const hash=async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(v=>v.toString(16).padStart(2,'0')).join('')
const request=()=>new Request('https://test.pet-life-center-web.pages.dev/api/providers/review',{headers:{Authorization:'Bearer '+token,'X-Reviewer-Id':'spoofed','X-Role':'admin'}})
describe('Website reviewer identity and governance fail closed',()=>{
 test('server registry controls actor; moderator cannot administer lifecycle',async()=>{
 const rows=[{id:'verified-staff',role:'moderator',token_sha256:await hash(),enabled:true,expires_at:new Date(Date.now()+60000).toISOString()}]
 const actor=await authenticateReviewer({request:request(),env:{PROVIDER_REVIEWER_REGISTRY:JSON.stringify(rows)}})
 expect(actor?.id).toBe('verified-staff');expect(canReview(actor!,'moderate')).toBe(true);expect(canReview(actor!,'recover')).toBe(false);expect(canReview(actor!,'delete')).toBe(false);expect(canReview(actor!,'restore')).toBe(false)
 rows[0].enabled=false;expect(await authenticateReviewer({request:request(),env:{PROVIDER_REVIEWER_REGISTRY:JSON.stringify(rows)}})).toBeNull()
 rows[0].enabled=true;rows[0].expires_at='2000-01-01T00:00:00Z';expect(await authenticateReviewer({request:request(),env:{PROVIDER_REVIEWER_REGISTRY:JSON.stringify(rows)}})).toBeNull()
 })
 test('malformed and duplicate registry cannot fall back to a shared credential',async()=>{
 const row={id:'staff',role:'admin',token_sha256:await hash(),enabled:true,expires_at:new Date(Date.now()+60000).toISOString()};
 for(const registry of ['{}','oops',JSON.stringify([row,row]),JSON.stringify([{...row,role:'owner'}])])expect(await authenticateReviewer({request:request(),env:{PROVIDER_REVIEWER_REGISTRY:registry,PROVIDER_REVIEW_SECRET:token}})).toBeNull()
 })
 test('shared reviewer is confined to exact existing Preview and cannot elevate',async()=>{
 const env={PROVIDER_REVIEW_SECRET:token,PROVIDER_WRITES_ENABLED:'true',CF_PAGES_BRANCH:'homepage-ads-p0-preview',CF_PAGES_URL:'https://test.pet-life-center-web.pages.dev'};
 expect((await authenticateReviewer({request:request(),env}))?.id).toBe('preview-shared-reviewer');expect(await authenticateReviewer({request:request(),env:{...env,CF_PAGES_BRANCH:'main'}})).toBeNull();expect(await authenticateReviewer({request:request(),env:{...env,CF_PAGES_URL:'https://other.test'}})).toBeNull()
 })
 test('missing legal inputs block expiry; hold prevents deletion; policy yields proposal only',()=>{
 expect(governanceBlockers()).toContain('RESTORE_DRILL_REQUIRED');expect(retentionDecision('report','2000-01-01',false)).toBe('blocked');expect(retentionDecision('report','2000-01-01',true)).toBe('hold');
 const p={...governancePolicy,approvedBy:'synthetic-test',approvedPolicyId:'test-only',retentionDays:Object.fromEntries(Object.keys(governancePolicy.retentionDays).map(k=>[k,10])) as typeof governancePolicy.retentionDays,backup:{owner:'test',rpoHours:1,rtoHours:1,lastRestoreDrill:'2000-01-01'},legalReviewed:true,assetRightsVerified:true};
 expect(retentionDecision('report','2000-01-01',false,p)).toBe('eligible-for-reviewed-deletion');expect(retentionDecision('report',null,false,p)).toBe('keep');expect(retentionDecision('report','bad',false,p)).toBe('blocked')
 })
})
