import { expect, test } from '@playwright/test'

async function seedPet(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('maohai-local-care', 5)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const transaction = database.transaction('pets', 'readwrite')
    transaction.objectStore('pets').put({ id: 'route-pet', name: 'Momo', avatar: '🐶', species: 'dog', birthDate: '2022-06-08' })
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
    })
    database.close()
  })
}

async function openHome(page: import('@playwright/test').Page) {
  await page.goto('/#/', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.getByTestId('home-add-record')).toBeVisible()
}

test('home canonical click paths remain distinct with responsive coverage at 390, 393 and 430 pixels', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390-en-US', 'One deterministic project supplies the three required viewport widths')
  await page.addInitScript(() => localStorage.setItem('maohai-app-locale', 'en-US'))
  await page.goto('/#/', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await seedPet(page)
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })

  await page.setViewportSize({ width: 393, height: 844 })

  await openHome(page)
    await page.locator('.album-location-pill').click()
    await expect(page).toHaveURL(/#\/$/)

    await openHome(page)
    await page.locator('.album-hero-tools .icon-only').click()
    await page.getByTestId('quick-add-health').click()
    await expect(page).toHaveURL(/#\/health-timeline\?mode=new$/)
    await expect(page.locator('.growth-card .editor-sheet')).toBeVisible()

    await openHome(page)
    await page.locator('.album-hero-tools .icon-only').click()
    await page.getByTestId('quick-add-journal').click()
    await expect(page).toHaveURL(/#\/records\/new$/)
    await expect(page.locator('[data-journal-context="general"]')).toBeVisible()

    await openHome(page)
    await page.getByTestId('home-add-record').click()
    await expect(page).toHaveURL(/#\/records\/new$/)
    await expect(page.locator('[data-journal-context="general"]')).toBeVisible()

    await openHome(page)
    await page.locator('.album-weather-pill').click()
    await expect(page).toHaveURL(/#\/weather$/)
    await expect(page.getByTestId('weather-route-view')).toBeVisible()

    await openHome(page)
    await page.getByTestId('home-reminders').click()
    await expect(page).toHaveURL(/#\/reminders$/)
    await expect(page.locator('.reminder-center-container')).toBeVisible()

    await openHome(page)
    await page.locator('.album-snapshot-card').filter({ hasText: 'Medication' }).click()
    await expect(page).toHaveURL(/#\/reminders\?kind=medication$/)

    await openHome(page)
    await page.locator('.album-care-card').filter({ hasText: 'Water' }).click()
    await expect(page).toHaveURL(/#\/records\/new\?context=water$/)
    await expect(page.locator('[data-journal-context="water"]')).toBeVisible()

    await openHome(page)
    await page.locator('.album-care-card').filter({ hasText: 'Sleep' }).click()
    await expect(page).toHaveURL(/#\/records\/new\?context=sleep$/)
    await expect(page.locator('[data-journal-context="sleep"]')).toBeVisible()

    await openHome(page)
    await page.getByTestId('home-medical').click()
    await expect(page).toHaveURL(/#\/medical$/)
    await expect(page.getByTestId('medical-unavailable-view')).toContainText('Future capability')

    await openHome(page)
    await page.getByTestId('home-sos').click()
    await expect(page).toHaveURL(/#\/event\/record$/)
    await expect(page.locator('.event-center-container')).toHaveAttribute('data-event-mode', 'record')

    await openHome(page)
    await page.getByTestId('home-scan').click()
    await expect(page).toHaveURL(/#\/guardian\/scanner$/)
    await expect(page.getByTestId('guardian-scanner-research-gate')).toContainText('RESEARCH ONLY')

    await openHome(page)
    await page.getByTestId('home-languages').click()
    await expect(page).toHaveURL(/#\/settings\/language$/)
    await expect(page.locator('#settings-language select')).toBeVisible()

    await openHome(page)
    await page.locator('.album-hero-tools .hero-photo').click()
    await expect(page).toHaveURL(/#\/album$/)
    await expect(page.getByTestId('album-manager')).toBeVisible()

    await openHome(page)
    await page.getByTestId('home-messages').click()
    await expect(page).toHaveURL(/#\/messages$/)

  await page.goto('/#/guardian', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.getByTestId('guardian-event-center').click()
  await expect(page).toHaveURL(/#\/event\/record$/)
  await expect(page.getByTestId('event-record-section')).toBeFocused()

  await page.goto('/#/guardian', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.getByTestId('guardian-emergency-recording').click()
  await expect(page).toHaveURL(/#\/event\/media$/)
  await expect(page.getByTestId('event-media-section')).toBeFocused()

  for (const width of [390, 393, 430]) {
    await page.setViewportSize({ width, height: width === 430 ? 932 : 844 })
    await openHome(page)
    await expect(page.locator('body')).not.toHaveJSProperty('scrollWidth', 0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  }

  await page.goto('/#/calendar', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.locator('.reminder-center-container')).toBeVisible()
  await expect(page).toHaveURL(/#\/calendar$/)
  await page.goto('/#/memories', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.locator('.memories-page')).toBeVisible()
  await expect(page).toHaveURL(/#\/memories$/)
  await page.goto('/#/event', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.locator('.event-center-container')).toHaveAttribute('data-event-mode', 'record')
  await expect(page).toHaveURL(/#\/event$/)
})
