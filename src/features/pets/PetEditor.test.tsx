import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import type { Pet } from '../../domain'
import PetEditor from './PetEditor'

const pet: Pet = { id: 'pet-1', name: 'Momo', avatar: '🐶', species: 'dog', coverPhoto: new Blob(['cover'], { type: 'image/jpeg' }) }

describe('Pet profile editor boundary', () => {
  test('edits profile fields without exposing the removed crop and cover-photo workflow', () => {
    const html = renderToStaticMarkup(createElement(PetEditor, { pet, onClose: () => {}, onSave: async () => {}, onCreateNew: () => {} }))
    expect(html).toContain('name="name"')
    expect(html).not.toContain('type="file"')
    expect(html).not.toContain('type="range"')
    expect(html).not.toContain('cover-preview')
    expect(html).not.toContain('crop-controls')
  })
})
