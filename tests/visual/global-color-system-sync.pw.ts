import { expect, test } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const evidenceRoot = path.resolve(process.env.PLAYWRIGHT_EVIDENCE_ROOT || 'test-results/playwright/global-color-system-sync')

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page, label: string) {
  const size = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }))
  expect(Math.max(size.document, size.body) - size.viewport, `${label}: horizontal overflow`).toBeLessThanOrEqual(1)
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

async function primary(page: import('@playwright/test').Page, index: number) {
  await page.locator('.bottom-nav').getByRole('button').nth(index).click()
}

async function capture(page: import('@playwright/test').Page, name: string) {
  await assertNoHorizontalOverflow(page, name)
  await page.screenshot({ path: path.join(evidenceRoot, `${name}.png`), animations: 'disabled' })
}

test('Guardian global colors stay consistent across primary and feature pages', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390-en-US', 'One deterministic Chromium project covers the responsive matrix')
  await mkdir(evidenceRoot, { recursive: true })
  await page.addInitScript(() => localStorage.setItem('maohai-app-locale', 'en-US'))
  await page.goto('/?guardianMessagesFixture=local', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await ensurePet(page)

  const activeStyles: Array<{ color: string; background: string }> = []
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 393, height: 892 },
    { width: 430, height: 932 },
  ]) {
    await page.setViewportSize(viewport)
    for (let index = 0; index < 5; index += 1) {
      await primary(page, index)
      await assertNoHorizontalOverflow(page, `primary-${index}-${viewport.width}`)
      activeStyles.push(await page.locator('.bottom-nav button.active').evaluate((element) => {
        const style = getComputedStyle(element)
        return { color: style.color, background: style.backgroundColor }
      }))
    }
  }
  expect(new Set(activeStyles.map((style) => `${style.color}|${style.background}`)).size).toBe(1)

  await page.setViewportSize({ width: 393, height: 892 })
  for (const [index, name, selector] of [
    [0, 'today', '.guardian-album-home'],
    [1, 'life', '[data-section="life"]'],
    [2, 'health', '[data-section="health"]'],
    [3, 'guardian', '[data-section="guardian"]'],
    [4, 'more', '[data-section="more"]'],
  ] as const) {
    await primary(page, index)
    await expect(page.locator(selector)).toBeVisible()
    await capture(page, `${name}-393x892`)
  }

  await primary(page, 1)
  await page.getByTestId('life-calendar').click()
  await expect(page.locator('.reminder-center-container')).toBeVisible()
  await capture(page, 'reminder-center-393x892')
  await page.locator('.reminder-center-container').getByRole('button', { name: /back/i }).click()

  await primary(page, 0)
  await page.getByTestId('home-messages').click()
  await expect(page.getByTestId('messages-conversation-list')).toBeVisible()
  await capture(page, 'messages-393x892')
  await page.locator('.messages-topbar > button').first().click()

  await primary(page, 1)
  await page.getByTestId('life-journal').click()
  await expect(page.locator('.memories-page')).toBeVisible()
  await capture(page, 'memories-393x892')
  await page.locator('.timeline-header button').first().click()

  await primary(page, 2)
  await page.locator('.environment-context-card').evaluate((element) => {
    element.scrollIntoView = () => { document.documentElement.dataset.weatherScrollTarget = 'environment-context-card' }
  })
  await page.getByTestId('health-weather').click()
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.weatherScrollTarget)).toBe('environment-context-card')
  await expect(page.locator('.environment-context-card')).toBeVisible()
  await page.locator('.environment-context-card').scrollIntoViewIfNeeded()
  await capture(page, 'weather-393x892')

  await primary(page, 4)
  await page.getByTestId('more-settings').click()
  await expect(page.locator('.settings-page')).toBeVisible()
  await capture(page, 'settings-393x892')

  await page.locator('.timeline-header button').first().click()
  await primary(page, 0)
  const focusTarget = page.locator('.g-action-tile').first()
  for (let step = 0; step < 24; step += 1) {
    await page.keyboard.press('Tab')
    if (await focusTarget.evaluate((element) => element === document.activeElement)) break
  }
  await expect(focusTarget).toBeFocused()
  expect(await focusTarget.evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe('none')

  await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'))
  for (let index = 0; index < 5; index += 1) {
    await primary(page, index)
    await assertNoHorizontalOverflow(page, `primary-${index}-text-200`)
  }
})
