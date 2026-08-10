import { describe, expect, test, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { BottomNav } from './BottomNav'

vi.mock('../i18n/translations', () => ({
  useTranslation: () => ({
    t: (key: string) => ({
      navPrimaryAria: 'Primary navigation',
      navToday: 'Today',
      navLife: 'Life',
      navHealth: 'Health',
      navGuardian: 'Guardian',
      navMore: 'More',
    })[key] ?? key,
  }),
}))

describe('BottomNav', () => {
  test('renders the five Guardian OS primary destinations', () => {
    const html = renderToStaticMarkup(createElement(BottomNav, { active: 'care', onChange: () => {} }))
    for (const label of ['Today', 'Life', 'Health', 'Guardian', 'More']) expect(html).toContain(label)
  })

  test('maps secondary routes to their highlighted primary destination', () => {
    const cases = [
      ['memories', 'Life'],
      ['calendar', 'Life'],
      ['life-timeline', 'Life'],
      ['health-timeline', 'Health'],
      ['event', 'Guardian'],
      ['settings', 'More'],
    ] as const
    for (const [active, label] of cases) {
      const html = renderToStaticMarkup(createElement(BottomNav, { active, onChange: () => {} }))
      expect(html).toContain(`class="active"`)
      expect(html).toMatch(new RegExp(`class="active"[^>]*>[\\s\\S]*?${label}`))
    }
  })

  test('dispatches all five primary destinations', () => {
    const onChange = vi.fn()
    const nav = BottomNav({ active: 'care', onChange })
    expect(nav.props.children).toHaveLength(5)
    const expected = ['care', 'life', 'health', 'guardian', 'more']
    nav.props.children.forEach((button: { props: { onClick: () => void } }, index: number) => {
      button.props.onClick()
      expect(onChange).toHaveBeenLastCalledWith(expected[index])
    })
  })
})
