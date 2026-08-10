import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const evidenceRoot = path.resolve(process.env.PLAYWRIGHT_EVIDENCE_ROOT || 'test-results/playwright/a2-batch2a')

async function capture(page: import('@playwright/test').Page, name: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, `${name}: horizontal overflow`).toBeLessThanOrEqual(1)
  await mkdir(evidenceRoot, { recursive: true })
  await page.screenshot({ path: path.join(evidenceRoot, `${name}.png`), animations: 'disabled' })
}

test('Batch 2A architecture-only screens remain reachable at 390x844', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390-en-US', 'Exact HQ evidence viewport only')
  await page.addInitScript(() => localStorage.setItem('maohai-app-locale', 'en-US'))
  await page.goto('/')

  const create = page.locator('.first-pet-onboarding').getByRole('button')
  if (await create.count()) {
    await create.click()
    await expect(page.locator('.pet-editor')).toBeVisible()
    await page.locator('input[name="name"]').fill('Guardian Test Pet')
    await page.locator('select[name="species"]').selectOption({ index: 0 })
    await capture(page, 'pet-editor')
    await page.locator('.pet-editor button.save-reminder').click()
  }

  await expect(page.locator('.island-hero')).toBeVisible()
  await capture(page, 'today')

  const nav = page.locator('.bottom-nav').getByRole('button')
  await expect(nav).toHaveCount(5)
  await nav.nth(1).click()
  await capture(page, 'life')

  await page.getByTestId('life-journal').click()
  await expect(page.locator('.memories-page')).toBeVisible()
  await capture(page, 'journal')
  await page.locator('.memories-page .timeline-header > button').click()

  await page.getByTestId('life-calendar').click()
  await expect(page.locator('.reminder-center-container')).toBeVisible()
  await capture(page, 'reminder-center')
  await page.locator('.reminder-center-container').getByRole('button', { name: /back/i }).click()
  await expect(page.getByTestId('life-journal')).toBeVisible()
})
