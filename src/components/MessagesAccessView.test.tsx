import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { MessagesAccessView } from './MessagesAccessView'

describe('Messages access boundary', () => {
  test('connects the launch entry to the existing planned module without claiming live messaging', () => {
    const html = renderToStaticMarkup(createElement(MessagesAccessView, { onBack: () => {} }))
    expect(html).toContain('data-testid="messages-access-page"')
    expect(html).toMatch(/E2E Encryption Testing|點對點加密技術測試中/)
    expect(html).toMatch(/Reserved|預留/)
    expect(html).not.toContain('Send message')
  })
})
