import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { guardianAuthSnapshot as guardianAuthCopy } from '../../i18n/canon/authSnapshot'
import { GuardianPasswordField } from './GuardianPasswordField'

describe('GuardianPasswordField', () => {
  test('defaults to a masked password input with an accessible visibility control', () => {
    const html = renderToStaticMarkup(createElement(GuardianPasswordField, {
      label: 'Password',
      showPasswordLabel: 'Show password',
      hidePasswordLabel: 'Hide password',
      value: 'guardian-secret',
      readOnly: true,
    }))

    expect(html).toContain('type="password"')
    expect(html).toContain('aria-label="Show password"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('guardian-password-toggle')
  })

  test('provides show and hide labels for every supported locale', () => {
    expect(Object.keys(guardianAuthCopy)).toHaveLength(7)
    for (const text of Object.values(guardianAuthCopy)) {
      expect(text.showPassword.trim()).not.toBe('')
      expect(text.hidePassword.trim()).not.toBe('')
      expect(text.showPassword).not.toBe(text.hidePassword)
    }
  })
})
