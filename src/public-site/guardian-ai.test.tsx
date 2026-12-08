import { describe, test, expect, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import W1Website from './W1Website'
import { AIResult } from './GuardianAI'
import { organize } from '../../functions/api/guardian-ai'
import type { AIContext } from '../../functions/api/guardian-ai'
import { aiError, validSummary, urgentText } from './guardian-ai-contract'
const input = { name:'小米',species:'cat',age:'3歲',weight:'4kg',notes:'昨天吃得比平常少，今天恢復。',locale:'zh-TW' }
const result = {summary:'使用者表示食量有變化。',timeline:['昨天較少，今天恢復。'],care:[],questionsForVet:['需要補充哪些紀錄？'],watchItems:['記錄食量'],urgentNotice:null}
function context(options: {key?:string; count?:number; body?:unknown; ip?:boolean; guard?:boolean; origin?:string; method?:string} = {}): AIContext {
 const statement = { bind: (..._args: unknown[])=>statement, first: async()=>({count:options.count??1}), run:async()=>({}) }
 return {request:new Request('https://example.test/api/guardian-ai',{method:options.method??'POST',headers:{'Content-Type':'application/json',...(options.ip===false?{}:{'CF-Connecting-IP':'192.0.2.1'}),...(options.origin?{Origin:options.origin}:{})},...(options.method==='GET'?{}:{body:JSON.stringify(options.body??input)})}),env:{OPENAI_API_KEY:options.key??'test-key-not-real',PLACES_GUARD:options.guard===false?undefined:{prepare:()=>statement} as AIContext['env']['PLACES_GUARD']},waitUntil:()=>{}}
}
const provider = (value: unknown = result) => vi.fn(async()=>Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(value)}]}]}))
describe('Guardian AI V1',()=>{
 test('route mounted in both locales',()=>{for(const p of ['/guardian/ai','/en-US/guardian/ai']) expect(renderToStaticMarkup(<W1Website pathname={p}/>)).toContain('data-guardian-ai')})
 test('AI card links to usable route and preserves Local/Care',()=>{const html=renderToStaticMarkup(<W1Website pathname="/guardian"/>);expect(html).toContain('href="/guardian/ai"');expect(html).toContain('開始整理');expect(html).toContain('href="/guardian-local"');expect(html).toContain('href="/guardian-care"')})
 test('missing secret fails closed before provider',async()=>{const f=provider();const r=await organize(context({key:''}),f);expect(r.status).toBe(503);expect(await r.json()).toEqual({error:'not_configured'});expect(f).not.toHaveBeenCalled()})
 test('missing guard and trusted IP fail closed',async()=>{for(const o of [{guard:false},{ip:false}])expect((await organize(context(o),provider())).status).toBe(503)})
 test('method and cross origin blocked',async()=>{expect((await organize(context({method:'GET'}),provider())).status).toBe(405);expect((await organize(context({origin:'https://evil.test'}),provider())).status).toBe(403)})
 test('valid structured response and bounded private provider request',async()=>{const f=provider();const r=await organize(context(),f);expect(r.status).toBe(200);expect(await r.json()).toEqual(result);expect(r.headers.get('Cache-Control')).toBe('no-store');const call=f.mock.calls as unknown as [string,RequestInit][];const body=JSON.parse(call[0][1].body as string);expect(body.store).toBe(false);expect(body.max_output_tokens).toBe(2500);expect(body.text.format.strict).toBe(true);expect(call[0][1].signal).toBeDefined()})
 test('schema rejects missing, extra and wrong fields',()=>{expect(validSummary(result)).toBe(true);for(const bad of [{},{...result,care:'text'},{...result,extra:true},{...result,summary:''},{...result,timeline:Array(13).fill('x')}])expect(validSummary(bad)).toBe(false)})
 test('malformed provider is safe',async()=>{expect((await organize(context(),provider({summary:'bad'}))).status).toBe(502);expect((await organize(context(),async()=>new Response('not json'))).status).toBe(503)})
 test('provider errors and refusal are safe',async()=>{expect((await organize(context(),async()=>new Response('secret provider body',{status:401}))).status).toBe(503);expect((await organize(context(),async()=>Response.json({status:'completed',output:[{type:'message',content:[{type:'refusal'}]}]}))).status).toBe(422)})
 test('429 blocks provider and maps UI message',async()=>{const f=provider(),r=await organize(context({count:4}),f);expect(r.status).toBe(429);expect(r.headers.get('Retry-After')).toBe('60');expect(f).not.toHaveBeenCalled();expect(aiError(429,'')).toContain('一分鐘')})
 test('input length and blank required fields blocked',async()=>{for(const body of [{...input,notes:'x'.repeat(8001)},{...input,name:''},{...input,notes:' '},{...input,age:3}]){const f=provider();expect((await organize(context({body}),f)).status).toBe(400);expect(f).not.toHaveBeenCalled()}})
 test('urgent notice forced from explicit words and rendered',async()=>{const r=await organize(context({body:{...input,notes:'呼吸困難'}}),provider());const data=await r.json();expect(data.urgentNotice).toBe(urgentText('zh-TW'));expect(renderToStaticMarkup(<AIResult result={data} english={false}/>)).toContain('role="alert"')})
 test('client does not expose key or persist health text',()=>{const s=readFileSync('src/public-site/GuardianAI.tsx','utf8');expect(s).not.toMatch(/OPENAI_API_KEY|localStorage|sessionStorage|console\.|analytics\s*\.\s*(?:track|identify|capture)\s*\(|dangerouslySetInnerHTML/);expect(s).toContain('/api/guardian-ai')})
 test('layout declares touch targets and narrow grid',()=>{const s=readFileSync('src/public-site/guardian-ai.css','utf8');expect(s).toContain('min-height: 44px');expect(s).toContain('minmax(0, 1fr)');expect(s).toContain('overflow-wrap: anywhere')})
})
