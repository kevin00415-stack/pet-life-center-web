import type { LiveLocale } from './routes'
import './business-hours.css'

const englishDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const chineseDays = ['一', '二', '三', '四', '五', '六', '日']

// The current Places adapter supplies joined weekday descriptions, not periods.
// Recognize explicit day labels only; preserve times and unknown source content.
export function parseBusinessHours(value: string | undefined, locale: LiveLocale) {
  const zh = locale === 'zh-TW'
  const days: string[][] = Array.from({ length: 7 }, () => [])
  const notes: string[][] = Array.from({ length: 7 }, () => [])
  const unparsed: string[] = []
  for (const part of (value ?? '').split(/[·・\n\r]+/).map(s => s.trim()).filter(Boolean)) {
    const match = /^(?:星期([一二三四五六日天])|週([一二三四五六日天])|(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))\s*[:：]\s*(.*)$/i.exec(part)
    if (!match) { unparsed.push(part); continue }
    const day = match[3] ? englishDays.findIndex(d => d.toLowerCase() === match[3].toLowerCase()) : chineseDays.indexOf((match[1] || match[2]).replace('天', '日'))
    const content = match[4].trim()
    if (!content) continue
    const periods = content.replace(/[（(]([^）)]+)[）)]/g, (_, note: string) => {
      if (note.trim()) notes[day].push(note.trim())
      return ''
    })
    for (const part of periods.split(/[,，、;；]\s*/).filter(Boolean)) {
      const hours = part.trim()
      if (!hours) continue
      if (/^(?:24\s*小時(?:營業)?|(?:Open )?24 hours)$/i.test(hours)) days[day].push(zh ? '24 小時' : '24 hours')
      else if (/^(?:公休|休息|休息日|不營業|Closed)$/i.test(hours)) days[day].push(zh ? '公休' : 'Closed')
      else if (/^(?:(?:上午|下午|中午|凌晨|早上|晚上)\s*)?\d{1,2}[:：]\d{2}\s*(?:[AP]M)?\s*(?:[–—−~～-]|至)\s*(?:(?:上午|下午|中午|凌晨|早上|晚上)\s*)?\d{1,2}[:：]\d{2}\s*(?:[AP]M)?$/i.test(hours)) days[day].push(hours)
      else notes[day].push(hours)
    }
  }
  return { days: days.map(lines => lines.length ? lines : [zh ? '未提供' : 'Not provided']), notes, unparsed }
}

export function BusinessHours({ value, locale }: { value?: string; locale: LiveLocale }) {
  const { days, notes, unparsed } = parseBusinessHours(value, locale)
  const labels = locale === 'zh-TW' ? chineseDays.map(day => `週${day}`) : englishDays
  const label = locale === 'zh-TW' ? '營業時間' : 'Business hours'
  const notesLabel = locale === 'zh-TW' ? '備註' : 'Notes'
  const times = (lines: string[]) => lines.map((line, i) => <span className="business-hours__time" key={i}>{line}</span>)
  return <div className="business-hours" role="region" aria-label={label} tabIndex={0}>
    <table className="business-hours__table" aria-label={label}>
      <thead><tr>{labels.map(day => <th scope="col" key={day}>{day}</th>)}</tr></thead>
      <tbody>
        <tr aria-label={label}>{days.map((lines, i) => <td key={i}>{times(lines)}</td>)}</tr>
        <tr className="business-hours__notes" aria-label={notesLabel}>{notes.map((lines, i) => <td key={i} aria-label={`${labels[i]} ${notesLabel}`}>{lines.length ? times(lines) : '—'}</td>)}</tr>
      </tbody>
    </table>
    {unparsed.length > 0 && <p className="business-hours__original">{locale === 'zh-TW' ? '來源原文：' : 'Source text: '}{unparsed.join(' · ')}</p>}
  </div>
}
