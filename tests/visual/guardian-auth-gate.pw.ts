import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 393, height: 892 }, locale: 'en-US' })

test('Messages requires Guardian Account before remote access', async ({ page }) => {
  await page.goto('/#/messages', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('sb-')) localStorage.removeItem(key)
  })
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.getByTestId('guardian-auth-gate')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Guardian Account' })).toBeVisible()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByLabel('Password')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})
