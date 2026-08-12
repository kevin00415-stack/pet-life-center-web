import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const evidenceRoot = path.resolve(process.env.PLAYWRIGHT_EVIDENCE_ROOT || 'test-results/playwright/today-ui-master')

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page, label: string) {
  const result = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }))
  expect(Math.max(result.document, result.body) - result.viewport, `${label}: horizontal overflow`).toBeLessThanOrEqual(1)
}

test('Today Figma 6:2 is responsive and safety-gated at 390, 393 and 430px', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390-en-US', 'One deterministic browser run covers the required widths')
  await page.addInitScript(() => localStorage.setItem('maohai-app-locale', 'en-US'))
  await page.goto('/?guardianMessagesFixture=local', { waitUntil: 'domcontentloaded', timeout: 60_000 })

  const create = page.locator('.first-pet-onboarding').getByRole('button')
  if (await create.count()) {
    await create.click()
    await page.locator('input[name="name"]').fill('Charlie')
    await page.locator('select[name="species"]').selectOption({ index: 0 })
    await page.locator('.pet-editor button.save-reminder').click()
    await expect(page.locator('.toast')).toBeHidden({ timeout: 5_000 })
  }

  await expect(page.locator('.guardian-album-home')).toBeVisible()
  await expect(page.locator('.album-quick-action')).toHaveCount(8)
  await mkdir(evidenceRoot, { recursive: true })

  for (const viewport of [
    { width: 390, height: 844, name: 'today-390x844' },
    { width: 393, height: 892, name: 'today-393x892' },
    { width: 430, height: 932, name: 'today-430x932' },
  ]) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await assertNoHorizontalOverflow(page, viewport.name)
    await expect(page.locator('.bottom-nav')).toBeVisible()
    if (viewport.width === 393) {
      const [weather, edit, add, photo] = await Promise.all([
        page.locator('.album-weather-pill').boundingBox(),
        page.locator('.album-hero-tools .hero-edit').boundingBox(),
        page.locator('.album-hero-tools .icon-only').boundingBox(),
        page.locator('.album-hero-tools .hero-photo').boundingBox(),
      ])
      expect(weather).toMatchObject({ width: 82, height: 32 })
      expect(edit).toMatchObject({ width: 58, height: 32 })
      expect(add).toMatchObject({ width: 32, height: 32 })
      expect(photo).toMatchObject({ width: 58, height: 32 })
      expect(Math.round(393 - (weather!.x + weather!.width))).toBe(16)
      expect(Math.round(393 - (photo!.x + photo!.width))).toBe(16)
      expect(Math.round(edit!.y - (weather!.y + weather!.height))).toBe(8)
      expect(Math.round(add!.x - (edit!.x + edit!.width))).toBe(7)
      expect(Math.round(photo!.x - (add!.x + add!.width))).toBe(7)
    }
    await page.screenshot({ path: path.join(evidenceRoot, `${viewport.name}.png`), animations: 'disabled', fullPage: false })
  }

  await page.getByTestId('home-messages').click()
  await expect(page.getByTestId('messages-conversation-list')).toBeVisible()
  await expect(page.getByRole('status')).toContainText(/local only|僅本機/i)
  await page.locator('.messages-topbar > button').first().click()

  await page.getByTestId('home-scan').click()
  await expect(page.getByText('Guardian Motion Scanner')).toBeVisible()
  await expect(page.getByText('RESEARCH ONLY')).toBeVisible()
  await page.locator('.bottom-nav button').first().click()

  await page.getByTestId('home-sos').click()
  await expect(page.locator('.event-center-container')).toBeVisible()
  await page.locator('.bottom-nav button').first().click()

  await page.getByTestId('home-medical').click()
  await expect(page).toHaveURL(/#\/medical$/)
  await expect(page.getByTestId('medical-unavailable-view')).toBeVisible()
  await page.locator('.bottom-nav button').first().click()

  await expect(page.locator('.guardian-album-home')).toBeVisible()
  await assertNoHorizontalOverflow(page, 'after route round-trip')
})
