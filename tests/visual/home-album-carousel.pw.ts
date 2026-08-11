import { expect, test } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import path from 'node:path'

const evidenceRoot = path.resolve('artifacts/home-album-carousel-v1')
const firstFixture = path.resolve('src/assets/feature-icons/memories-3d.webp')
const secondFixture = path.resolve('src/assets/feature-icons/health-3d.webp')

async function seedAlbum(page: import('@playwright/test').Page) {
  const [first, second] = await Promise.all([readFile(firstFixture), readFile(secondFixture)])
  await page.evaluate(async ({ firstBase64, secondBase64 }) => {
    const decode = (value: string) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
    const firstBlob = new Blob([decode(firstBase64)], { type: 'image/webp' })
    const secondBlob = new Blob([decode(secondBase64)], { type: 'image/webp' })
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('maohai-local-care', 5)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const transaction = database.transaction(['pets', 'media'], 'readwrite')
    transaction.objectStore('pets').put({ id: 'carousel-pet', name: 'Momo', avatar: '🐶', species: 'dog', birthDate: '2022-06-08', coverPhoto: firstBlob, coverMimeType: firstBlob.type, coverMediaId: 'album-first' })
    transaction.objectStore('media').put({ id: 'album-first', metadata: { id: 'album-first', petId: 'carousel-pet', createdAt: 2, type: 'photo', mimeType: firstBlob.type, fileName: 'album-first.webp', fileSize: firstBlob.size, source: 'gallery', context: 'album', entityType: 'pet-album', entityId: 'carousel-pet' }, blob: firstBlob })
    transaction.objectStore('media').put({ id: 'album-second', metadata: { id: 'album-second', petId: 'carousel-pet', createdAt: 1, type: 'photo', mimeType: secondBlob.type, fileName: 'album-second.webp', fileSize: secondBlob.size, source: 'gallery', context: 'album', entityType: 'pet-album', entityId: 'carousel-pet' }, blob: secondBlob })
    await new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error) })
    database.close()
  }, { firstBase64: first.toString('base64'), secondBase64: second.toString('base64') })
}

test('Hero album stays on Home, swipes both directions, previews and routes to album/profile tools', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390-zh-TW-text-200', 'One deterministic 393px run covers the carousel path')
  await page.setViewportSize({ width: 393, height: 892 })
  await page.addInitScript(() => localStorage.setItem('maohai-app-locale', 'zh-TW'))
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await seedAlbum(page)
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })
  await mkdir(evidenceRoot, { recursive: true })

  const hero = page.getByTestId('hero-album-media')
  const indicator = page.getByTestId('hero-album-indicator')
  await expect(hero).toBeVisible()
  await expect(indicator).toHaveText('1 / 2')
  await page.screenshot({ path: path.join(evidenceRoot, '01-home-first-393.png'), animations: 'disabled' })

  await hero.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 320 })
  await hero.dispatchEvent('pointerup', { pointerType: 'touch', clientX: 90 })
  await expect(indicator).toHaveText('2 / 2')
  await expect(page).toHaveURL(/#\/$/)
  await page.screenshot({ path: path.join(evidenceRoot, '02-swipe-left-second-393.png'), animations: 'disabled' })

  await hero.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 90 })
  await hero.dispatchEvent('pointerup', { pointerType: 'touch', clientX: 320 })
  await expect(indicator).toHaveText('1 / 2')
  await expect(page).toHaveURL(/#\/$/)
  await page.screenshot({ path: path.join(evidenceRoot, '03-swipe-right-first-393.png'), animations: 'disabled' })

  await hero.click()
  if (!await page.getByRole('dialog').count()) await hero.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: '關閉預覽' }).click()

  await page.locator('.album-hero-tools .hero-photo').click()
  await expect(page).toHaveURL(/#\/album$/)
  await expect(page.getByTestId('album-manager')).toBeVisible()
  await expect(page.getByText('目前封面')).toBeVisible()
  await page.getByLabel('排序').selectOption('oldest')
  await expect(page.getByLabel('排序')).toHaveValue('oldest')
  await page.locator('article[data-media-id="album-second"]').getByRole('button', { name: '設為封面' }).click()
  await expect(page.locator('article[data-media-id="album-second"]')).toContainText('目前封面')
  page.once('dialog', (dialog) => dialog.accept())
  await page.locator('article[data-media-id="album-first"]').getByRole('button', { name: '刪除媒體' }).click()
  await expect(page.locator('article[data-media-id="album-first"]')).toHaveCount(0)
  await page.getByLabel('返回').click()

  await page.locator('.album-hero-tools .icon-only').click()
  await expect(page.getByTestId('home-quick-add')).toBeVisible()
  await expect(page.getByTestId('quick-add-video')).toBeVisible()
  await expect(page.getByTestId('quick-add-health')).toBeVisible()
  await expect(page.getByTestId('quick-add-journal')).toBeVisible()
  const chooserPromise = page.waitForEvent('filechooser')
  await page.getByTestId('quick-add-photo').click()
  const chooser = await chooserPromise
  await chooser.setFiles(secondFixture)
  await expect(page).toHaveURL(/#\/$/)
  await expect(indicator).toHaveText('1 / 2')

  await page.locator('.album-hero-tools .icon-only').click()
  const videoChooserPromise = page.waitForEvent('filechooser')
  await page.getByTestId('quick-add-video').click()
  await videoChooserPromise
  await expect(page).toHaveURL(/#\/$/)

  await page.locator('.album-hero-tools .hero-edit').click()
  await expect(page.locator('.pet-editor')).toBeVisible()
  await expect(page.locator('.pet-editor input[type="file"]')).toHaveCount(0)
  await expect(page.locator('.pet-editor input[type="range"]')).toHaveCount(0)
  await expect(page.locator('.pet-editor .cover-editor')).toHaveCount(0)
})
