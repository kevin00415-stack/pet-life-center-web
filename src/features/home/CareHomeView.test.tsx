import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import type { GrowthRecord, Pet } from '../../domain'
import { CareHomeView } from './CareHomeView'

const idleWeatherContext = {
  state: { status: 'IDLE' as const },
  manualResults: [],
  useCurrentLocation: async () => {},
  searchManualLocations: async () => {},
  useManualLocation: async () => {},
}

const pet: Pet = {
  id: 'pet-1',
  name: 'Momo',
  species: 'dog',
  avatar: '🐶',
  birthDate: '2022-06-08',
}

function props(overrides: Record<string, unknown> = {}) {
  return {
    pets: [pet],
    pet,
    activePet: pet.id,
    setActivePet: () => {},
    setEditingPet: () => {},
    nextItem: undefined,
    complete: async () => {},
    snooze: async () => {},
    navigateHomeEntry: () => {},
    setEditorKind: () => {},
    activeReminders: [],
    todayItems: [],
    medicationDone: 0,
    medicationMissed: [],
    todayMedication: [],
    medicationRate: 0,
    recordOccurrence: async () => {},
    filter: 'today' as const,
    setFilter: () => {},
    shown: [],
    remove: async () => {},
    vetVisits: [],
    setOpenVetVisit: () => {},
    exportVetPdf: () => {},
    exportData: async () => {},
    restoreInputRef: { current: null },
    importData: async () => {},
    growthRecords: [],
    reminders: [],
    memories: [],
    media: [],
    onAddAlbumFiles: async () => {},
    nav: null,
    weatherContext: idleWeatherContext,
    ...overrides,
  }
}

describe('Guardian Album Home v11', () => {
  test('renders the Guardian hierarchy and all eight launch entries', () => {
    const html = renderToStaticMarkup(createElement(CareHomeView, props()))
    expect(html).toContain('class="album-hero"')
    expect(html).toContain('album-snapshot-section')
    expect(html).toContain('album-care-section')
    expect(html).toContain('album-actions-section')
    for (const id of ['home-sos', 'home-medical', 'home-scan', 'home-add-record', 'home-reminders', 'home-messages', 'home-memories', 'home-languages']) {
      expect(html).toContain(`data-testid="${id}"`)
    }
  })

  test('keeps research and medical safety boundaries on launch entries', () => {
    const html = renderToStaticMarkup(createElement(CareHomeView, props()))
    expect(html).toMatch(/Future capability|未來功能/)
    expect(html).toMatch(/does not provide diagnosis|不提供.*診斷/)
    expect(html).toMatch(/E2E Encryption Testing|點對點加密技術測試中/)
  })

  test('renders the selected pet and latest weight without changing domain data', () => {
    const weights: GrowthRecord[] = [
      { id: 'old', petId: pet.id, date: '2026-07-20', weightKg: 6.2, note: '', createdAt: 1 },
      { id: 'new', petId: pet.id, date: '2026-07-31', weightKg: 6.5, note: '', createdAt: 2 },
    ]
    const html = renderToStaticMarkup(createElement(CareHomeView, props({ growthRecords: weights })))
    expect(html).toContain('Momo')
    expect(html).toContain('6.5')
    expect(html).toContain('<strong>6.5')
  })

  test('uses arrows for album media and keeps pet switching on named dots', () => {
    const single = renderToStaticMarkup(createElement(CareHomeView, props()))
    expect(single).not.toContain('album-pet-arrow')

    const second: Pet = { ...pet, id: 'pet-2', name: 'Nana' }
    const multiple = renderToStaticMarkup(createElement(CareHomeView, props({ pets: [pet, second] })))
    expect(multiple).not.toContain('album-pet-arrow')
    expect(multiple).toContain('aria-label="Nana"')

    const media = [
      { id: 'one', metadata: { id: 'one', petId: pet.id, createdAt: 2, type: 'photo' as const, mimeType: 'image/png', fileName: 'one.png', fileSize: 1, source: 'gallery' as const, context: 'album', entityType: 'pet-album', entityId: pet.id }, blob: new Blob(['1'], { type: 'image/png' }) },
      { id: 'two', metadata: { id: 'two', petId: pet.id, createdAt: 1, type: 'photo' as const, mimeType: 'image/png', fileName: 'two.png', fileSize: 1, source: 'gallery' as const, context: 'album', entityType: 'pet-album', entityId: pet.id }, blob: new Blob(['2'], { type: 'image/png' }) },
    ]
    const album = renderToStaticMarkup(createElement(CareHomeView, props({ media })))
    expect(album).toContain('album-pet-arrow previous')
    expect(album).toContain('album-pet-arrow next')
    expect(album).toContain('1 / 2')
  })
})
