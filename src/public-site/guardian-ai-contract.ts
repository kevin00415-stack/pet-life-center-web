export const MAX_NOTES = 8000
export const MAX_BODY_BYTES = 36000
export interface HealthInput { name: string; species: 'dog' | 'cat' | 'other'; age: string; weight: string; notes: string; locale: 'zh-TW' | 'en-US' }
export interface HealthSummary { summary: string; timeline: string[]; care: string[]; questionsForVet: string[]; watchItems: string[]; urgentNotice: string | null }
const fields = ['summary', 'timeline', 'care', 'questionsForVet', 'watchItems', 'urgentNotice'] as const
export function validInput(value: unknown): value is HealthInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const v = value as Record<string, unknown>
  return Object.keys(v).length === 6 && ['name','species','age','weight','notes','locale'].every(k => typeof v[k] === 'string') &&
    (v.name as string).trim().length > 0 && (v.name as string).length <= 80 &&
    ['dog','cat','other'].includes(v.species as string) && ['zh-TW','en-US'].includes(v.locale as string) &&
    (v.age as string).length <= 40 && (v.weight as string).length <= 40 &&
    (v.notes as string).trim().length > 0 && (v.notes as string).length <= MAX_NOTES
}
export function validSummary(value: unknown): value is HealthSummary {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const v = value as Record<string, unknown>
  const text = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0 && s.length <= 2000
  return Object.keys(v).length === fields.length && fields.every(k => Object.hasOwn(v,k)) && text(v.summary) &&
    ['timeline','care','questionsForVet','watchItems'].every(k => Array.isArray(v[k]) && v[k].length <= 12 && v[k].every(text)) &&
    (v.urgentNotice === null || text(v.urgentNotice)) && JSON.stringify(v).length <= 16000
}
export const summarySchema = { type: 'object', additionalProperties: false, required: [...fields], properties: {
  summary: { type: 'string', minLength: 1, maxLength: 2000 },
  ...Object.fromEntries(['timeline','care','questionsForVet','watchItems'].map(k => [k,{ type:'array', maxItems:12, items:{ type:'string', minLength:1, maxLength:2000 } }])),
  urgentNotice: { type:['string','null'], maxLength:2000 },
} }
export function urgentText(locale: HealthInput['locale']) {
  return locale === 'zh-TW' ? '文字可能涉及緊急狀況，請盡快聯絡獸醫／急診，不要等待 AI 整理。這不是診斷或嚴重度判斷。' : 'Your text may describe an emergency. Contact a veterinarian or emergency clinic promptly; do not wait for AI. This is not a diagnosis or severity assessment.'
}
// A conservative text reminder, never a negative triage decision. Absence means nothing about safety.
export function hasUrgentWords(text: string) { return /呼吸困難|無法呼吸|昏迷|失去意識|抽搐|大量出血|無法排尿|吞.*毒|誤食.*毒|中毒|difficulty breathing|cannot breathe|unconscious|seizure|heavy bleeding|unable to urinate|poison/i.test(text) }
export function aiError(status: number, code: string, english = false) {
  if (status === 429) return english ? 'Too many requests. Wait one minute before trying again.' : '整理次數已達上限，請等待一分鐘後再試。'
  if (status === 503 && code === 'not_configured') return english ? 'AI service is not configured.' : 'AI 服務尚未設定'
  if (status === 400 || status === 413) return english ? 'Check the required fields and input length (8,000 characters maximum).' : '請檢查必填欄位及輸入長度（觀察內容最多 8,000 字）。'
  return english ? 'AI is temporarily unavailable. Your input remains on this page; try again later.' : 'AI 服務暫時無法使用。輸入仍保留在此頁，請稍後再試。'
}
