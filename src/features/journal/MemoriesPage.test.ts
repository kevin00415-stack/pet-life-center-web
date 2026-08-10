import { describe, expect, test } from 'vitest'
import { parseJournalStats, serializeJournalStats } from './journal-stats'

// Feature-owned regression coverage follows the Journal module.

describe('Life Journal locale-neutral stats', () => {
  test('stores canonical observation codes instead of translated labels', () => {
    const stats = {
      appetite: 'APPETITE_NORMAL', water: 'WATER_LOW', exercise: 'EXERCISE_CALM', sleep: 'SLEEP_DEEP',
      urination: 'URINATION_NORMAL', defecation: 'DEFECATION_NORMAL', vomiting: 'VOMITING_NONE',
      medication: 'MEDICATION_TAKEN', body: 'BODY_ITCHY',
    }
    const serialized = serializeJournalStats(stats)
    expect(serialized).not.toMatch(/[\u3400-\u9fff]/)
    expect(parseJournalStats(`${serialized}\nOwner note`)).toEqual({ stats, cleanNote: 'Owner note' })
  })

  test('continues to read existing records that contain legacy labels', () => {
    const legacy = `--- DAILY JOURNAL STATS ---
Appetite: 😋 正常 | Water: 💧 正常 | Exercise: 🐕 活力充沛 | Sleep: 😴 熟睡 | Urination: 🚽 尿量正常 | Defecation: 💩 便便正常 | Vomiting: 🟢 無嘔吐 | Medication: 💊 已服藥 | Body: ✨ 精神極佳
-------------------------
Legacy note`
    expect(parseJournalStats(legacy)).toMatchObject({ cleanNote: 'Legacy note', stats: { appetite: '😋 正常', vomiting: '🟢 無嘔吐' } })
  })
})
