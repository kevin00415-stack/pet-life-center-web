import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test, vi } from 'vitest'
import { GuardianOverviewView, HealthOverviewView, LifeOverviewView, MoreOverviewView } from './InformationArchitectureViews'

vi.mock('../i18n/translations', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

describe('Guardian OS information architecture hubs', () => {
  test('Life exposes all approved existing secondary entries', () => {
    const html = renderToStaticMarkup(createElement(LifeOverviewView, { onNavigate: vi.fn() }))
    for (const entry of ['life-journal', 'life-photos', 'life-videos', 'life-calendar', 'life-timeline']) {
      expect(html).toContain(`data-testid="${entry}"`)
    }
  })

  test('Guardian exposes record and evidence routes while keeping Scanner and Tracking disabled', () => {
    const html = renderToStaticMarkup(createElement(GuardianOverviewView, { onOpenEvent: vi.fn() }))
    expect(html).toContain('data-testid="guardian-event-center"')
    expect(html).toContain('data-testid="guardian-emergency-recording"')
    expect(html).toContain('Guardian Motion Scanner')
    expect(html).toContain('Lost Pet / BLE / GPS')
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(2)
    expect(html).not.toContain('data-testid="guardian-scanner"')
    expect(html).not.toContain('data-testid="guardian-tracking"')
  })

  test('Health exposes one correctly mapped weather entry', () => {
    const html = renderToStaticMarkup(createElement(HealthOverviewView, {
      onNavigate: vi.fn(),
      onNewVetVisit: vi.fn(),
      onExportVetReport: vi.fn(),
      weatherContext: { state: { status: 'IDLE' }, manualResults: [], useCurrentLocation: vi.fn(), searchManualLocations: vi.fn(), useManualLocation: vi.fn() },
    }))
    expect(html.match(/data-testid="health-weather"/g)).toHaveLength(1)
    expect(html).not.toContain('data-testid="health-environment"')
  })

  test('More exposes settings and the three approved public-document destinations', () => {
    const html = renderToStaticMarkup(createElement(MoreOverviewView, { onNavigate: vi.fn() }))
    for (const entry of ['more-settings', 'more-language', 'more-theme', 'more-backup', 'more-website', 'more-privacy', 'more-terms']) {
      expect(html).toContain(`data-testid="${entry}"`)
    }
    expect(html).toContain('website#privacy')
    expect(html).toContain('website#terms')
  })
})
