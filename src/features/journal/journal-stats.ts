export interface JournalStats {
  appetite?: string
  water?: string
  exercise?: string
  sleep?: string
  urination?: string
  defecation?: string
  vomiting?: string
  medication?: string
  body?: string
}

export function parseJournalStats(note: string): { stats: JournalStats | null; cleanNote: string } {
  if (!note) return { stats: null, cleanNote: '' }
  const marker = '--- DAILY JOURNAL STATS ---'
  const index = note.indexOf(marker)
  if (index === -1) return { stats: null, cleanNote: note }

  const endMarker = '-------------------------'
  const endIndex = note.indexOf(endMarker, index + marker.length)
  if (endIndex === -1) return { stats: null, cleanNote: note }

  const statsString = note.slice(index + marker.length, endIndex).trim()
  const cleanNote = note.slice(endIndex + endMarker.length).trim()
  const stats: JournalStats = {}
  statsString.split('|').forEach((part) => {
    const [key, value] = part.split(':').map((item) => item.trim())
    if (!key || !value) return
    if (key === 'Appetite') stats.appetite = value
    if (key === 'Water') stats.water = value
    if (key === 'Exercise') stats.exercise = value
    if (key === 'Sleep') stats.sleep = value
    if (key === 'Urination') stats.urination = value
    if (key === 'Defecation') stats.defecation = value
    if (key === 'Vomiting') stats.vomiting = value
    if (key === 'Medication') stats.medication = value
    if (key === 'Body') stats.body = value
  })
  return { stats, cleanNote }
}

export function serializeJournalStats(stats: Required<JournalStats>) {
  return `--- DAILY JOURNAL STATS ---
Appetite: ${stats.appetite} | Water: ${stats.water} | Exercise: ${stats.exercise} | Sleep: ${stats.sleep} | Urination: ${stats.urination} | Defecation: ${stats.defecation} | Vomiting: ${stats.vomiting} | Medication: ${stats.medication} | Body: ${stats.body}
-------------------------`
}
