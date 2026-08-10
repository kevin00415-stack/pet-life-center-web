import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const evidenceRoot = path.resolve(process.env.PLAYWRIGHT_EVIDENCE_ROOT || 'test-results/playwright/evidence')
const locale = (testInfo: TestInfo) => {
  const match = /(zh-TW|zh-CN|en-US|ja-JP|ko-KR|de-DE|fr-FR)/.exec(testInfo.project.name)
  return match?.[1] || 'zh-TW'
}
const isEnglish = (testInfo: TestInfo) => locale(testInfo) === 'en-US'
const websiteLocale = (testInfo: TestInfo) => locale(testInfo)
const appPath = process.env.PLAYWRIGHT_BASE_PATH || '/'
const websitePath = `${appPath.endsWith('/') ? appPath : `${appPath}/`}website`

async function assertVisualSafety(page: Page, label: string) {
  const result = await page.evaluate(() => {
    const root = document.documentElement
    const overflow = root.scrollWidth - root.clientWidth
    const clipped: string[] = []
    for (const element of Array.from(document.querySelectorAll<HTMLElement>('button, a, label, h1, h2, h3, p, summary'))) {
      const style = getComputedStyle(element)
      const box = element.getBoundingClientRect()
      if (box.width > 0 && box.height > 0 && style.overflow === 'hidden' && (element.scrollWidth > element.clientWidth + 2 || element.scrollHeight > element.clientHeight + 2)) {
        clipped.push((element.innerText || element.getAttribute('aria-label') || element.tagName).trim().slice(0, 80))
      }
    }
    return { overflow, clipped: clipped.slice(0, 10) }
  })
  expect(result.overflow, `${label}: horizontal overflow`).toBeLessThanOrEqual(1)
  expect(result.clipped, `${label}: clipped controls/text`).toEqual([])
  return result
}

async function capture(page: Page, testInfo: TestInfo, order: string, label: string, fullPage = false) {
  await assertVisualSafety(page, label)
  await mkdir(evidenceRoot, { recursive: true })
  const file = path.join(evidenceRoot, `${testInfo.project.name}-${order}-${label}.png`)
  await page.screenshot({ path: file, fullPage, animations: 'disabled' })
  return file
}

async function createPet(page: Page, testInfo: TestInfo) {
  const create = page.locator('.first-pet-onboarding').getByRole('button')
  if (await create.count()) {
    await create.click()
    await expect(page.locator('.pet-editor')).toBeVisible()
    await page.locator('input[name="name"]').fill(isEnglish(testInfo) ? 'Guardian Test Pet' : '守護測試毛孩')
    await page.locator('select[name="species"]').selectOption({ index: 0 })
    await capture(page, testInfo, '02', 'pet-editor')
    await page.locator('.pet-editor button.save-reminder').evaluate((button: HTMLButtonElement) => button.click())
    await expect(page.locator('.island-hero')).toBeVisible()
  }
}

test.beforeEach(async ({ page }, testInfo) => {
  await page.addInitScript(({ appLanguage, publicLanguage }) => {
    localStorage.setItem('maohai-app-locale', appLanguage)
    localStorage.setItem('maohai-public-site-locale', publicLanguage)
  }, { appLanguage: locale(testInfo), publicLanguage: websiteLocale(testInfo) })
  if (testInfo.project.name.includes('text-200')) {
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('font-size', '200%', 'important'))
    })
  }
})

test('deployed website, reload, language persistence, and responsive layout', async ({ page }, testInfo) => {
  await page.goto(websitePath)
  await expect(page).toHaveURL(/\/website$/)
  await expect(page.locator('html')).toHaveAttribute('lang', websiteLocale(testInfo))
  await expect(page.locator('.site-language-select')).toHaveValue(websiteLocale(testInfo))
  await expect(page.locator('.site-language-select option')).toHaveCount(7)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`lang=${websiteLocale(testInfo)}$`))
  await expect(page.locator('link[rel="alternate"]')).toHaveCount(8)
  await expect(page).toHaveTitle(/.+/)
  await capture(page, testInfo, '01', 'website', true)
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.locator('html')).toHaveAttribute('lang', websiteLocale(testInfo))
  await assertVisualSafety(page, 'website after reload')
})

test('app priority screens remain usable and responsive', async ({ page }, testInfo) => {
  await page.goto(appPath)
  await expect(page.locator('html')).toHaveAttribute('lang', locale(testInfo))
  await createPet(page, testInfo)
  await capture(page, testInfo, '03', 'care-home')

  await page.locator('.more').click()
  await expect(page.locator('.settings-page')).toBeVisible()
  await expect(page.locator('.settings-page select').first()).toHaveValue(locale(testInfo))
  await expect(page.locator('.settings-page select').first().locator('option')).toHaveCount(7)
  await capture(page, testInfo, '04', 'settings')
  await page.locator('.settings-page .timeline-header > button').click()

  const nav = page.locator('.bottom-nav')
  await expect(nav).toBeVisible()
  const navButtons = nav.getByRole('button')
  await expect(navButtons).toHaveCount(5)
  await navButtons.nth(0).click()
  await capture(page, testInfo, '05', 'today')
  await navButtons.nth(1).click()
  await capture(page, testInfo, '06', 'life')
  await page.getByTestId('life-journal').click()
  await capture(page, testInfo, '07', 'memories')
  if (testInfo.project.name === 'mobile-390-en-US') {
    await page.locator('.new-memory').click()
    await page.locator('.memory-editor input[name="title"]').fill('Persistent journal record')
    await page.locator('.memory-editor .save-reminder').click()
    await expect(page.locator('.memory-list')).toContainText('Persistent journal record')
    await expect(page.locator('.environment-snapshot.unknown')).toBeVisible()
  }
  await navButtons.nth(2).click()
  await capture(page, testInfo, '08', 'health')
  await page.getByTestId('health-timeline').click()
  await capture(page, testInfo, '09', 'health-timeline')
  if (testInfo.project.name === 'mobile-390-en-US') {
    await page.locator('.growth-add-primary').click()
    await page.locator('.growth-card input[name="weightKg"]').fill('6.2')
    await page.locator('.growth-card .save-reminder').click()
    const growthRow = page.locator('.growth-history article').first()
    await expect(growthRow).toContainText('6.2 kg')
    await growthRow.getByRole('button').first().click()
    await page.locator('.growth-card input[name="weightKg"]').fill('6.4')
    await page.locator('.growth-card .save-reminder').click()
    await expect(page.locator('.growth-history article').first()).toContainText('6.4 kg')
  }
  await navButtons.nth(3).click()
  await capture(page, testInfo, '10', 'guardian')
  await expect(page.locator('.ia-future [aria-disabled="true"]')).toHaveCount(2)
  await navButtons.nth(4).click()
  await capture(page, testInfo, '11', 'more')
  await navButtons.nth(0).click()

  await expect(page.locator('.senior-action, .visual-comparison-action, .music-action')).toHaveCount(0)
  await page.locator('.event-action').click()
  await capture(page, testInfo, '12', 'event-center')
  await page.locator('.event-center-container').getByRole('button').first().evaluate((button: HTMLButtonElement) => button.click())
  await expect(page.getByTestId('guardian-event-center')).toBeVisible()

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 })
  await expect(page.locator('html')).toHaveAttribute('lang', locale(testInfo))
  await expect(page.getByTestId('guardian-event-center')).toBeVisible()
  await assertVisualSafety(page, 'app after reload')
  if (testInfo.project.name === 'mobile-390-en-US') {
    await page.locator('.bottom-nav').getByRole('button').nth(2).click()
    await page.getByTestId('health-timeline').click()
    await expect(page.locator('.growth-history article').first()).toContainText('6.4 kg')
    await page.locator('.bottom-nav').getByRole('button').nth(1).click()
    await page.getByTestId('life-journal').click()
    await expect(page.locator('.memory-list')).toContainText('Persistent journal record')
  }
})

test.afterAll(async () => {
  await mkdir(evidenceRoot, { recursive: true })
  await writeFile(path.join(evidenceRoot, 'README.txt'), 'Generated by the Guardian P0 release visual gate.\n', 'utf8')
})
