import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const evidenceRoot = path.resolve(process.env.PLAYWRIGHT_EVIDENCE_ROOT || 'test-results/playwright/global-button-system-batch1')

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page, label: string) {
  const result = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }))
  expect(Math.max(result.document, result.body) - result.viewport, `${label}: horizontal overflow`).toBeLessThanOrEqual(1)
}

async function capture(page: import('@playwright/test').Page, name: string) {
  await assertNoHorizontalOverflow(page, name)
  await page.screenshot({ path: path.join(evidenceRoot, `${name}.png`), animations: 'disabled', fullPage: true })
}

async function navigatePrimary(page: import('@playwright/test').Page, index: number) {
  await page.locator('.bottom-nav').getByRole('button').nth(index).click()
}

async function ensurePet(page: import('@playwright/test').Page) {
  const create = page.locator('.first-pet-onboarding').getByRole('button')
  if (await create.count()) {
    await create.click()
    await page.locator('input[name="name"]').fill('Charlie')
    await page.locator('select[name="species"]').selectOption({ index: 0 })
    await page.locator('.pet-editor button.save-reminder').click()
    await expect(page.locator('.toast')).toBeHidden({ timeout: 5_000 })
  }
}

test('Batch 1 buttons stay responsive, reachable and keyboard-visible', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390-en-US', 'One deterministic browser run covers all required widths')
  await mkdir(evidenceRoot, { recursive: true })
  await page.addInitScript(() => localStorage.setItem('maohai-app-locale', 'en-US'))
  await page.goto('/')
  await ensurePet(page)

  for (const viewport of [
    { width: 390, height: 844, suffix: '390x844' },
    { width: 393, height: 892, suffix: '393x892' },
    { width: 430, height: 932, suffix: '430x932' },
  ]) {
    await page.setViewportSize(viewport)
    await navigatePrimary(page, 0)
    await expect(page.locator('.guardian-album-home')).toBeVisible()
    await capture(page, `today-${viewport.suffix}`)

    await navigatePrimary(page, 1)
    await expect(page.locator('[data-section="life"]')).toBeVisible()
    await capture(page, `life-${viewport.suffix}`)

    await navigatePrimary(page, 2)
    await expect(page.locator('[data-section="health"]')).toBeVisible()
    await capture(page, `health-${viewport.suffix}`)

    await navigatePrimary(page, 3)
    await expect(page.locator('[data-section="guardian"]')).toBeVisible()
    await capture(page, `guardian-${viewport.suffix}`)

    await navigatePrimary(page, 4)
    await expect(page.locator('[data-section="more"]')).toBeVisible()
    await capture(page, `more-${viewport.suffix}`)

    await navigatePrimary(page, 1)
    await page.getByTestId('life-calendar').click()
    await expect(page.locator('.reminder-center-container')).toBeVisible()
    await capture(page, `reminder-center-${viewport.suffix}`)
    await page.locator('.reminder-center-container').getByRole('button', { name: /back/i }).click()
  }

  await navigatePrimary(page, 0)
  const firstAction = page.locator('.g-action-tile').first()
  for (let step = 0; step < 20; step += 1) {
    await page.keyboard.press('Tab')
    if (await firstAction.evaluate((element) => element === document.activeElement)) break
  }
  await expect(firstAction).toBeFocused()
  expect(await firstAction.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none')

  await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'))
  for (const [index, name] of [[0, 'today'], [1, 'life'], [2, 'health'], [3, 'guardian'], [4, 'more']] as const) {
    await navigatePrimary(page, index)
    await assertNoHorizontalOverflow(page, `${name}-text-200`)
    const clipped = await page.locator('.g-button__label,.g-action-tile__copy').evaluateAll((elements) => elements.filter((element) => element.scrollHeight > element.clientHeight + 2).length)
    expect(clipped, `${name}: clipped button text at 200%`).toBe(0)
  }
  await navigatePrimary(page, 1)
  await page.getByTestId('life-calendar').click()
  await expect(page.locator('.reminder-center-container')).toBeVisible()
  await assertNoHorizontalOverflow(page, 'reminder-center-text-200')
  const reminderClipped = await page.locator('.reminder-center-container .g-button__label').evaluateAll((elements) => elements.filter((element) => element.scrollHeight > element.clientHeight + 2).map((element) => element.textContent?.trim() || 'unnamed'))
  expect(reminderClipped, `reminder-center: clipped button text at 200%: ${reminderClipped.join(', ')}`).toEqual([])
})
