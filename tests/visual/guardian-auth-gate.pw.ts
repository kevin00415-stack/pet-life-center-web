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
  const password = page.locator('.guardian-password-control input')
  const toggle = page.getByRole('button', { name: 'Show password' })
  await expect(password).toHaveAttribute('type', 'password')
  await password.fill('guardian-secret')
  await toggle.click()
  await expect(password).toHaveAttribute('type', 'text')
  await expect(password).toHaveValue('guardian-secret')
  await expect(password).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Hide password' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveValue('guardian-secret')
  await page.route('**/auth/v1/token**', async (route) => {
    await route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ code: 'invalid_credentials', msg: 'Invalid login credentials' }) })
  })
  await page.getByLabel('Email').fill('preview-auth@example.test')
  const authRequest = page.waitForRequest((request) => request.method() === 'POST' && request.url().includes('/auth/v1/token'))
  await password.press('Enter')
  await authRequest
  await expect(page.getByRole('alert')).toContainText('The email or password is incorrect')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

for (const width of [390, 393, 430]) {
  test(`password visibility remains usable without overflow at ${width}px and 200% text`, async ({ page }) => {
    await page.setViewportSize({ width, height: 892 })
    await page.goto('/#/messages', { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) if (key.startsWith('sb-')) localStorage.removeItem(key)
      document.documentElement.style.fontSize = '200%'
    })
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
    const password = page.locator('.guardian-password-control input')
    const toggle = page.getByRole('button', { name: 'Show password' })
    await expect(password).toHaveAttribute('type', 'password')
    await expect(toggle).toHaveCSS('width', '48px')
    await expect(toggle).toHaveCSS('height', '48px')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}
