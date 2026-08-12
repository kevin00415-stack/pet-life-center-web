import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test.use({ viewport: { width: 393, height: 892 }, locale: 'en-US' })

function captureRuntimeErrors(page: import('@playwright/test').Page, runtimeErrors: string[]) {
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) return
    if (request.url().startsWith('blob:') && failure === 'net::ERR_ABORTED') return
    runtimeErrors.push(`${request.url()}: ${failure}`)
  })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?guardianMessagesFixture=local#/messages', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.evaluate(async () => {
    localStorage.setItem('maohai-app-locale', 'en-US')
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('guardian-messages-local-v1')
      request.onsuccess = () => resolve()
      request.onerror = () => resolve()
      request.onblocked = () => resolve()
    })
  })
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.getByTestId('messages-conversation-list')).toBeVisible()
})

test('conversation, durable messages, media references and soft deletion work at 393px', async ({ page }) => {
  const runtimeErrors: string[] = []
  captureRuntimeErrors(page, runtimeErrors)
  mkdirSync('artifacts/messages-v1', { recursive: true })
  await expect(page.getByText('No conversations yet')).toBeVisible()
  await page.getByRole('button', { name: 'New conversation' }).first().click()
  await page.getByLabel('Contact name').fill('Dr. Lee')
  await page.getByLabel('Email invite').fill('doctor@example.test')
  await page.getByRole('button', { name: 'Create' }).click()
  await expect(page.getByTestId('messages-chat-room')).toBeVisible()

  const composer = page.getByLabel('Message')
  await composer.fill('Charlie is feeling better today.')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.getByText('Charlie is feeling better today.')).toBeVisible()
  await expect(page.getByText('Pending').last()).toBeVisible()

  await page.locator('input[type=file]').nth(0).setInputFiles('src/assets/home-island-v1.webp')
  await expect(page.getByAltText('home-island-v1.webp')).toBeVisible()
  await page.locator('input[type=file]').nth(2).setInputFiles({ name: 'walk.mp4', mimeType: 'video/mp4', buffer: Buffer.from('guardian-video-reference') })
  await expect(page.getByLabel('walk.mp4')).toBeVisible()

  const guardianBackup = await page.evaluate(async () => {
    const store = await import('/src/device-store.ts')
    return store.createBackup()
  })
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase('guardian-messages-local-v1')
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('messages-database-delete-blocked'))
    })
  })
  await page.evaluate(async (backup) => {
    const store = await import('/src/device-store.ts')
    await store.restoreBackup(backup)
  }, guardianBackup)
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.getByTestId('messages-conversation-list')).toBeVisible()
  await page.getByRole('button', { name: /Dr\. Lee/ }).click()
  await expect(page.getByText('Charlie is feeling better today.')).toBeVisible()
  await expect(page.getByAltText('home-island-v1.webp')).toBeVisible()
  await page.screenshot({ path: 'artifacts/messages-v1/chat-room-393.png' })

  await page.getByRole('button', { name: 'More' }).last().click()
  await page.getByRole('button', { name: 'Delete for me' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('walk.mp4')).toHaveCount(0)

  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByTestId('messages-conversation-list')).toBeVisible()
  await expect(page.getByText('Dr. Lee')).toBeVisible()
  await page.screenshot({ path: 'artifacts/messages-v1/conversation-list-393.png' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

  await page.getByRole('button', { name: /Dr\. Lee/ }).click()
  await page.getByRole('button', { name: 'More' }).first().click()
  await page.getByRole('button', { name: 'Delete conversation' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('No conversations yet')).toBeVisible()
  expect(runtimeErrors).toEqual([])
})

test('200 percent text and keyboard focus keep composer usable without horizontal overflow', async ({ page }) => {
  const runtimeErrors: string[] = []
  captureRuntimeErrors(page, runtimeErrors)
  await page.getByRole('button', { name: 'New conversation' }).first().click()
  await page.getByLabel('Contact name').fill('Alex')
  await page.getByLabel('Email invite').fill('alex@example.test')
  await page.getByRole('button', { name: 'Create' }).click()
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  const composer = page.getByLabel('Message')
  await composer.focus()
  await expect(composer).toBeFocused()
  await expect(page.getByTestId('message-composer')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 430, height: 932 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  expect(runtimeErrors).toEqual([])
})
