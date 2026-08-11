import { expect, test } from '@playwright/test'

async function seedPets(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('maohai-local-care', 5)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const transaction = database.transaction(['pets', 'reminders'], 'readwrite')
    transaction.objectStore('pets').clear()
    transaction.objectStore('reminders').clear()
    transaction.objectStore('pets').put({ id: 'pet-active', name: 'Momo', avatar: '🐶', species: 'dog' })
    transaction.objectStore('pets').put({ id: 'pet-other', name: 'Nana', avatar: '🐱', species: 'cat' })
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
    })
    database.close()
  })
}

async function createReminder(page: import('@playwright/test').Page, kind: 'medication' | 'feeding' | 'vet', title: string) {
  await page.getByTestId('reminder-add').click()
  const editor = page.getByTestId('reminder-editor')
  await expect(editor).toBeVisible()
  await expect(editor).toHaveAttribute('data-mode', 'create')
  await expect(editor.locator('select[name="petId"]')).toHaveValue('pet-active')
  await editor.locator(`[data-reminder-kind="${kind}"]`).click()
  await editor.locator('input[name="title"]').fill(title)
  await editor.locator('button.save-reminder').click()
  await expect(editor).toBeHidden()
  await page.locator('[data-reminder-tab="all"]').click()
  await expect(page.getByText(title, { exact: true }).first()).toBeVisible()
}

test('Reminder Center add/cancel/save persists Medication, Feeding and Vet at required widths', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390-en-US', 'One deterministic project supplies 390, 393 and 430px validation')
  await page.addInitScript(() => localStorage.setItem('maohai-app-locale', 'en-US'))
  await page.goto('/#/reminders', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await seedPets(page)
  await page.reload({ waitUntil: 'commit', timeout: 120_000 })
  await expect(page.getByTestId('reminder-add')).toBeVisible({ timeout: 120_000 })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#/calendar', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.getByTestId('reminder-add').click()
  await expect(page.getByTestId('reminder-editor')).toBeVisible()
  await page.getByTestId('reminder-editor-close').click()
  await expect(page.getByTestId('reminder-editor')).toBeHidden()
  await expect(page).toHaveURL(/#\/calendar$/)
  await page.goto('/#/reminders', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await createReminder(page, 'medication', 'Route medication reminder')

  await page.setViewportSize({ width: 393, height: 892 })
  await page.goto('/#/reminders', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await createReminder(page, 'feeding', 'Route feeding reminder')

  await page.setViewportSize({ width: 430, height: 932 })
  await page.goto('/#/reminders', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await createReminder(page, 'vet', 'Route vet reminder')

  await page.reload({ waitUntil: 'commit', timeout: 120_000 })
  await expect(page.getByTestId('reminder-add')).toBeVisible({ timeout: 120_000 })
  await page.locator('[data-reminder-tab="all"]').click()
  for (const title of ['Route medication reminder', 'Route feeding reminder', 'Route vet reminder']) {
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible()
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})
