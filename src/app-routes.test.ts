import { describe, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { APP_ROUTE_ALIASES, hashForView, resolveAppHash } from './app-routes'
import { HOME_ENTRY_CONTRACT } from './features/home/home-entry-contract'

describe('Guardian home route contract', () => {
  test('maps each routed home intent to its canonical view', () => {
    for (const [intent, entry] of Object.entries(HOME_ENTRY_CONTRACT)) {
      expect(entry.intent).toBe(intent)
      expect(entry.label.length).toBeGreaterThan(0)
      expect(entry.targetView.length).toBeGreaterThan(0)
      if (!entry.canonicalRoute || !entry.view) continue
      const resolved = resolveAppHash(entry.canonicalRoute)
      expect(resolved.view, entry.intent).toBe(entry.view)
      expect(resolved.isAlias, entry.intent).toBe(false)
    }
  })

  test('wires every route-owned intent from the Home source', () => {
    const source = readFileSync('src/features/home/CareHomeView.tsx', 'utf8')
    for (const entry of Object.values(HOME_ENTRY_CONTRACT)) {
      if (!entry.canonicalRoute) continue
      expect(source, entry.intent).toContain(`navigateHomeEntry('${entry.intent}')`)
    }
    for (const localIntent of ['weather-current-location', 'pet-profile-edit', 'pet-album-add', 'quick-add-photo', 'quick-add-video']) {
      expect(source, localIntent).toContain(`data-home-intent="${localIntent}"`)
    }
  })

  test('keeps semantically distinct home actions on distinct targets', () => {
    expect(HOME_ENTRY_CONTRACT['sos-emergency-recording'].canonicalRoute).not.toBe(HOME_ENTRY_CONTRACT['journal-create'].canonicalRoute)
    expect(HOME_ENTRY_CONTRACT['medical-provider-search'].canonicalRoute).not.toBe(HOME_ENTRY_CONTRACT['health-overview'].canonicalRoute)
    expect(HOME_ENTRY_CONTRACT['weather-detail'].canonicalRoute).not.toBe(HOME_ENTRY_CONTRACT['weather-current-location'].canonicalRoute)
    expect(HOME_ENTRY_CONTRACT['pet-album-manage'].targetView).not.toBe(HOME_ENTRY_CONTRACT['pet-profile-edit'].targetView)
  })

  test('preserves reminder and journal legacy hashes as aliases', () => {
    expect(APP_ROUTE_ALIASES).toEqual({ '#/calendar': '#/reminders', '#/memories': '#/journal', '#/event': '#/event/record' })
    expect(resolveAppHash('#/calendar')).toMatchObject({ view: 'calendar', canonicalHash: '#/reminders', isAlias: true })
    expect(resolveAppHash('#/memories')).toMatchObject({ view: 'memories', canonicalHash: '#/journal', isAlias: true })
    expect(resolveAppHash('#/event')).toMatchObject({ view: 'event', canonicalHash: '#/event/record', context: { eventMode: 'record' }, isAlias: true })
  })

  test('carries supported deep-link context without changing target ownership', () => {
    expect(resolveAppHash('#/reminders?kind=medication')).toMatchObject({ view: 'calendar', context: { reminderKind: 'medication' } })
    expect(resolveAppHash('#/records/new?context=water')).toMatchObject({ view: 'records-new', context: { journalContext: 'water' } })
    expect(resolveAppHash('#/records/new?context=sleep')).toMatchObject({ view: 'records-new', context: { journalContext: 'sleep' } })
    expect(resolveAppHash('#/settings/language')).toMatchObject({ view: 'settings', context: { settingsSection: 'language' } })
    expect(resolveAppHash('#/guardian/scanner')).toMatchObject({ view: 'guardian', context: { guardianGate: 'scanner' } })
    expect(resolveAppHash('#/event/record')).toMatchObject({ view: 'event', context: { eventMode: 'record' }, isAlias: false })
    expect(resolveAppHash('#/event/media')).toMatchObject({ view: 'event', context: { eventMode: 'media' }, isAlias: false })
    expect(resolveAppHash('#/health-timeline?mode=new')).toMatchObject({ view: 'health-timeline', context: { healthMode: 'new' } })
  })

  test('uses canonical hashes for internal navigation', () => {
    expect(hashForView('calendar')).toBe('#/reminders')
    expect(hashForView('memories')).toBe('#/journal')
  })
})
