import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 393, height: 892 }, locale: 'en-US' })

test('translation states are explicit static fixtures and never claim runtime translation', async ({ page }) => {
  const runtimeErrors: string[] = []
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  await page.goto('/?guardianTranslationPreview=fixture#/messages', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.getByTestId('messages-translation-preview')).toBeVisible()
  await expect(page.getByText('STATIC UI FIXTURE · NO PROVIDER · NO TEXT SENT')).toBeVisible()
  await expect(page.getByText('今日は散歩が楽しかったです。')).toBeVisible()
  await expect(page.getByText('今天散步很開心。')).toBeVisible()
  await expect(page.getByText('Runtime status: UNAVAILABLE / NOT CONFIGURED')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  mkdirSync('artifacts/messages-realtime-translation-v1', { recursive: true })
  await page.screenshot({ path: 'artifacts/messages-realtime-translation-v1/translation-preview-393.png' })
  expect(runtimeErrors).toEqual([])
})
test('translation preview remains bounded at 390 and 430 widths with 200 percent text', async ({ page }) => {
  await page.goto('/?guardianTranslationPreview=fixture#/messages', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  for (const width of [390, 430]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 932 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  }
  await page.setViewportSize({ width: 393, height: 892 })
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await expect(page.getByText('STATIC UI FIXTURE · NO PROVIDER · NO TEXT SENT')).toBeVisible()
})
