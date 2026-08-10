import { describe, expect, test } from 'vitest'
import { growthRecordFromForm } from './growth-record'

// Feature-owned regression coverage follows the Health module.

describe('growth record create and edit', () => {
  test('creates a new record without dropping valid zero measurements', () => {
    const form = new FormData()
    form.set('date', '2026-08-09'); form.set('weightKg', '6.25'); form.set('bodyLengthCm', '0')
    expect(growthRecordFromForm(form, 'pet-1', undefined, () => 'growth-1', 100)).toMatchObject({ id: 'growth-1', bodyLengthCm: 0, createdAt: 100 })
  })

  test('edits in place without changing identity or creation time', () => {
    const existing = { id: 'growth-1', petId: 'pet-1', date: '2026-08-08', weightKg: 6, note: '', createdAt: 100 }
    const form = new FormData()
    form.set('date', '2026-08-09'); form.set('weightKg', '6.4'); form.set('note', 'Updated')
    expect(growthRecordFromForm(form, 'pet-1', existing, () => 'must-not-run', 200)).toMatchObject({ id: 'growth-1', date: '2026-08-09', weightKg: 6.4, note: 'Updated', createdAt: 100 })
  })
})
