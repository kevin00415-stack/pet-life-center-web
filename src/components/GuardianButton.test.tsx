import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { GuardianActionTile, GuardianButton, GuardianIconButton } from './GuardianButton'

describe('Guardian Button System', () => {
  test('exposes primary, secondary, danger and compact variants', () => {
    for (const variant of ['primary', 'secondary', 'danger', 'compact'] as const) {
      const html = renderToStaticMarkup(createElement(GuardianButton, { variant }, 'Action'))
      expect(html).toContain(`g-button--${variant}`)
      expect(html).toContain('type="button"')
    }
  })

  test('exposes selected and disabled interaction states without changing behavior props', () => {
    const html = renderToStaticMarkup(createElement(GuardianButton, { selected: true, disabled: true }, 'Selected'))
    expect(html).toContain('is-selected')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('disabled=""')
  })

  test('renders action tiles as buttons or links with the same visual language', () => {
    const button = renderToStaticMarkup(createElement(GuardianActionTile, { icon: '!', label: 'Care', tone: 'medical' }))
    const link = renderToStaticMarkup(createElement(GuardianActionTile, { icon: '!', label: 'Website', href: '/website' }))
    expect(button).toContain('<button')
    expect(button).toContain('g-tone--medical')
    expect(link).toContain('<a')
    expect(link).toContain('href="/website"')
  })

  test('keeps icon controls at the shared touch-target class', () => {
    const html = renderToStaticMarkup(createElement(GuardianIconButton, { 'aria-label': 'Edit' }, '✎'))
    expect(html).toContain('g-icon-button')
    expect(html).toContain('aria-label="Edit"')
  })

  test('marks compact action tiles as the shared primary-action label variant', () => {
    const html = renderToStaticMarkup(createElement(GuardianActionTile, { icon: '!', label: 'Long primary action', density: 'compact' }))
    expect(html).toContain('g-action-tile--compact')
    expect(html).toContain('<b>Long primary action</b>')
  })
})
