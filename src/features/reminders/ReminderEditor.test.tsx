import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import type { Pet } from '../../domain'
import ReminderEditor from './ReminderEditor'

const pets: Pet[] = [
  { id: 'pet-1', name: 'Momo', species: 'dog', avatar: '🐶' },
  { id: 'pet-2', name: 'Nana', species: 'cat', avatar: '🐱' },
]

describe('ReminderEditor create contract', () => {
  test('reuses one create editor with all six reminder kinds and the active pet selected', () => {
    const html = renderToStaticMarkup(createElement(ReminderEditor, {
      pets,
      initialKind: 'medication',
      initialPetId: 'pet-2',
      voices: [],
      onClose: () => {},
      onSave: async () => {},
    }))

    expect(html).toContain('data-mode="create"')
    for (const kind of ['medication', 'feeding', 'vet', 'vaccine', 'care', 'other']) {
      expect(html).toContain(`data-reminder-kind="${kind}"`)
    }
    expect(html).toMatch(/<option value="pet-2" selected="">Nana<\/option>/)
  })
})
