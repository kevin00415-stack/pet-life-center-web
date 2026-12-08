import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { LiveLocale } from './routes'
import { internalHref } from './routes'
import { MAX_NOTES, aiError, hasUrgentWords, urgentText, validSummary } from './guardian-ai-contract'
import type { HealthInput, HealthSummary } from './guardian-ai-contract'
import './guardian-ai.css'
const labels = (english: boolean) => english ? ['Summary','Timeline / changes','Reported care and medication','Questions for your veterinarian','Observations to record'] : ['重點摘要','時間線／變化','目前照護與用藥整理','需向獸醫確認的問題清單','可持續觀察項目']
export function AIResult({result,english}:{result:HealthSummary;english:boolean}) {
 const headings=labels(english)
 return <div className="gai-results">{result.urgentNotice && <p className="gai-warning" role="alert">{result.urgentNotice}</p>}<section><h2>{headings[0]}</h2><p>{result.summary}</p></section>{(['timeline','care','questionsForVet','watchItems'] as const).map((key,index)=><section key={key}><h2>{headings[index+1]}</h2>{result[key].length ? <ul>{result[key].map((line,i)=><li key={i}>{line}</li>)}</ul> : <p>{english?'Not provided / insufficient information.':'未提供／資料不足。'}</p>}</section>)}</div>
}
export function GuardianAI({locale}:{locale:LiveLocale}) {
 const english=locale==='en-US', blank=():HealthInput=>({name:'',species:'dog',age:'',weight:'',notes:'',locale})
 const [form,setForm]=useState<HealthInput>(blank),[result,setResult]=useState<HealthSummary|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[copyStatus,setCopyStatus]=useState('')
 const controller=useRef<AbortController|null>(null), generation=useRef(0), resultHeading=useRef<HTMLHeadingElement|null>(null)
 useEffect(()=>()=>{generation.current++;controller.current?.abort()},[])
 function edit(key:keyof HealthInput,value:string) {setForm(previous=>({...previous,[key]:value}));setResult(null);setCopyStatus('');setError('')}
 function clear() {generation.current++;controller.current?.abort();controller.current=null;setForm(blank());setResult(null);setError('');setCopyStatus('');setLoading(false)}
 function example() {setResult(null);setError('');setCopyStatus('');setForm({name:english?'Mochi':'麻糬',species:'cat',age:english?'3 years':'3 歲',weight:'4 kg',locale,notes:english?'Example (fictional):\nObservations: Ate half the usual amount yesterday, usual amount today.\nDiet / stool / activity: Usual food, stool not recorded; played this morning.\nMedication / supplements: Names not recorded.\nVet tests: No results available.\nQuestions: What records should I bring to the next appointment?':'範例（虛構資料）：\n近期症狀／觀察：昨天吃了平常一半，今天恢復平常食量。\n飲食／排便／活動：原本飼料，排便未記錄；今天早上有玩耍。\n用藥／保健品：名稱尚未整理。\n獸醫檢查／檢驗數值：暫無報告。\n想問獸醫：下次回診需要帶哪些紀錄？'})}
 async function submit(event:FormEvent) {
  event.preventDefault(); if(loading)return
  const run=++generation.current, abort=new AbortController();controller.current=abort
  setLoading(true);setError('');setResult(null);setCopyStatus('')
  const timer=setTimeout(()=>abort.abort(),30000)
  try {
   const response=await fetch('/api/guardian-ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,locale}),signal:abort.signal,cache:'no-store'})
   const data=await response.json()
   if(run!==generation.current)return
   if(!response.ok) {setError(aiError(response.status,data?.error,english));return}
   if(!validSummary(data))throw new Error('invalid_response')
   setResult(data); requestAnimationFrame(()=>resultHeading.current?.focus())
  } catch {if(run===generation.current)setError(aiError(503,'unavailable',english))}
  finally {clearTimeout(timer);if(run===generation.current){setLoading(false);controller.current=null}}
 }
 async function copyResult() {
  if(!result)return
  const h=labels(english), sections=[result.summary,...[result.timeline,result.care,result.questionsForVet,result.watchItems].map(items=>items.map(s=>'• '+s).join('\n')|| (english?'Not provided.':'未提供。'))]
  const text=[english?'AI organizes information only; no diagnosis or prescriptions.':'AI 協助整理資訊，不提供診斷或處方。',result.urgentNotice,...h.map((title,i)=>title+'\n'+sections[i])].filter(Boolean).join('\n\n')
  try {await navigator.clipboard.writeText(text);setCopyStatus(english?'Copied.':'已複製。')}catch{setCopyStatus(english?'Copy failed. Select the result text and copy manually.':'複製失敗，請選取結果文字手動複製。')}
 }
 return <section className="w2-section gai" data-guardian-ai lang={locale}>
  <p className="w2-eyebrow">Guardian · Smart Pet Platform V1</p><h1>{english?'AI health organizer':'AI 健康整理助手'}</h1>
  <nav className="gai-entries" aria-label={english?'Choose a service':'選擇服務'}>
   <a href={internalHref('search',locale)}><strong>{english?'Find places':'找店家'}</strong><span>{english?'Government registry search':'政府登記資料搜尋'}</span></a>
   <a href="#gai-health-form"><strong>{english?'Health organizer':'健康整理'}</strong><span>{english?'Organize notes for your vet':'整理觀察與就醫問題'}</span></a>
   <a href={internalHref('knowledge',locale)+'#faq'}><strong>{english?'Care knowledge':'照護知識'}</strong><span>{english?'Static FAQs · no AI chat':'靜態 FAQ・非互動 AI'}</span></a>
  </nav>
  <p className="gai-disclaimer">{english?'AI organizes information, without diagnosis or prescriptions. It cannot replace a veterinarian or recommend medication dose changes.':'AI 協助整理資訊，不提供診斷或處方，不替代獸醫，也不建議調整藥物劑量。'}</p>
  <p>{english?'When you submit, your text is sent through our server to OpenAI. We do not save your health text or send it to analytics. Input is kept only on this page and disappears when you leave or refresh. Provider data handling is subject to its policies; this is not a zero-retention promise. Please omit names, phone numbers and other personal identifiers.':'按下整理後，內容會經本站伺服器傳送至 OpenAI。本站不保存健康全文，也不傳給分析服務；輸入只保留在此頁，離開或重新載入即消失。供應商資料處理依其政策，不代表零保存承諾。請勿填入飼主姓名、電話或其他個人識別資料。'}</p>
  <p>{english?'If you believe your pet needs urgent help, contact a veterinarian immediately. An absent alert does not mean your pet is safe.':'若你認為毛孩需要緊急協助，請立即聯絡獸醫；沒有顯示警訊不代表安全。'}</p>
  <div className="gai-grid"><form id="gai-health-form" tabIndex={-1} onSubmit={submit} autoComplete="off">
   <fieldset disabled={loading}><legend>{english?'1. Pet and observations':'1. 毛孩資料與觀察'}</legend>
    <label>{english?'Pet name (required)':'毛孩名稱（必填）'}<input required maxLength={80} value={form.name} onChange={e=>edit('name',e.target.value)}/></label>
    <label>{english?'Species':'種類'}<select value={form.species} onChange={e=>edit('species',e.target.value)}><option value="dog">{english?'Dog':'犬'}</option><option value="cat">{english?'Cat':'貓'}</option><option value="other">{english?'Other':'其他'}</option></select></label>
    <div className="gai-pair"><label>{english?'Age (optional)':'年齡（選填）'}<input maxLength={40} value={form.age} onChange={e=>edit('age',e.target.value)} placeholder={english?'e.g. 3 years':'例如：3 歲'}/></label><label>{english?'Weight with unit (optional)':'體重與單位（選填）'}<input maxLength={40} value={form.weight} onChange={e=>edit('weight',e.target.value)} placeholder="4 kg"/></label></div>
    <label>{english?'Health observations (required)':'健康觀察內容（必填）'}<textarea required rows={12} maxLength={MAX_NOTES} value={form.notes} onChange={e=>edit('notes',e.target.value)} aria-describedby="gai-notes-help" placeholder={english?'Symptoms / dates and changes\nDiet / stool / activity\nMedication / supplements (as reported)\nVet tests / values / units\nPoints to discuss with your vet':'近期症狀／觀察日期與變化\n飲食／排便／活動\n用藥／保健品（依原紀錄）\n獸醫檢查／檢驗數值與單位\n想整理給獸醫看的重點'}/></label>
    <p id="gai-notes-help">{form.notes.length} / {MAX_NOTES} · {english?'Dates, units and unknown details help avoid assumptions.':'請保留日期、單位；不確定的內容可寫「不知道」。'}</p>
    <button type="button" onClick={example}>{english?'Fill an example':'一鍵填入範例'}</button>
   </fieldset>
   {hasUrgentWords(form.notes)&&<p role="alert" className="gai-warning">{urgentText(locale)}</p>}
   <div className="gai-actions"><button type="submit" disabled={loading}>{loading?(english?'Organizing…':'整理中…'):result?(english?'Organize again':'重新整理'):(english?'Organize with AI':'AI 幫我整理')}</button><button type="button" onClick={clear}>{english?'Clear':'清除'}</button></div>
   {loading&&<p role="status">{english?'Usually within 30 seconds. You can clear to cancel.':'通常在 30 秒內完成，可按清除取消。'}</p>}{error&&<p role="alert" className="gai-warning">{error}</p>}
  </form><div aria-busy={loading}><h2 ref={resultHeading} tabIndex={-1}>{english?'2. Organized information':'2. 整理結果'}</h2>{result?<><p>{english?'Review against your original notes before sharing with a veterinarian. AI may make mistakes.':'交給獸醫前，請核對原始紀錄；AI 可能整理錯誤。'}</p><AIResult result={result} english={english}/><button type="button" onClick={copyResult}>{english?'Copy result':'複製結果'}</button><p role="status">{copyStatus}</p></>:<p>{english?'Your summary, timeline and questions will appear here after submission.':'送出後，這裡會顯示摘要、時間線與要問獸醫的問題。'}</p>}</div></div>
 </section>
}
