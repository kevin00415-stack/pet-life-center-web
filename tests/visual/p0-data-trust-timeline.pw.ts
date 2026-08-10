import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const evidenceRoot = path.resolve(process.env.PLAYWRIGHT_EVIDENCE_ROOT || 'docs/evidence/p0-data-trust-timeline-v1')

async function capture(page: Page, name: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name}: horizontal overflow`).toBeLessThanOrEqual(1)
  await mkdir(evidenceRoot, { recursive: true })
  await page.screenshot({ path: path.join(evidenceRoot, `${name}.png`), animations: 'disabled' })
}

test('P0 data trust and timeline evidence at 390x844', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-390-en-US', 'Exact HQ evidence viewport only')
  await page.addInitScript(() => localStorage.setItem('maohai-app-locale', 'en-US'))
  await page.goto('/')

  const create = page.locator('.first-pet-onboarding').getByRole('button')
  if (await create.count()) {
    await create.click()
    await page.locator('input[name="name"]').fill('Guardian Trust Pet')
    await page.locator('select[name="species"]').selectOption({ index: 0 })
    await page.locator('.pet-editor button.save-reminder').click()
  }
  await expect(page.locator('.island-hero')).toBeVisible()

  await page.locator('.bottom-nav').getByRole('button').nth(4).click()
  await page.getByTestId('more-backup').click()
  const backupBlock = page.locator('.settings-block').filter({ hasText: 'Backup & Restore' })
  await backupBlock.scrollIntoViewIfNeeded()
  await expect(backupBlock.getByRole('button')).toHaveCount(2)
  await capture(page, '01-backup-restore-ui-390x844')

  await page.locator('.bottom-nav').getByRole('button').nth(1).click()
  await page.getByTestId('life-journal').click()
  await page.locator('.new-memory').click()
  await page.locator('.memory-editor input[name="title"]').fill('P0 timeline trust journal')
  await page.locator('.memory-editor .save-reminder').click()
  await expect(page.locator('.memory-list')).toContainText('P0 timeline trust journal')
  await page.locator('.memory-list').scrollIntoViewIfNeeded()
  await capture(page, '02-journal-record-created-390x844')

  await page.locator('.memories-page .timeline-header > button').click()
  await page.getByTestId('life-timeline').click()
  const journalTimelineCard = page.locator('.timeline-card').filter({ hasText: 'P0 timeline trust journal' })
  await expect(journalTimelineCard).toHaveCount(1)
  await journalTimelineCard.scrollIntoViewIfNeeded()
  await capture(page, '03-unified-timeline-journal-390x844')

  await page.locator('.bottom-nav').getByRole('button').nth(2).click()
  await page.getByTestId('health-timeline').click()
  await page.locator('.growth-add-primary').click()
  await page.locator('.growth-card input[name="weightKg"]').fill('6.2')
  await page.locator('.growth-card .save-reminder').click()
  await expect(page.locator('.growth-history article').first()).toContainText('6.2 kg')
  await page.locator('.growth-history article').first().scrollIntoViewIfNeeded()
  await capture(page, '04-health-timeline-preserved-390x844')
})
