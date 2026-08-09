import { defineConfig, devices } from '@playwright/test'

const preview = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4318'

export default defineConfig({
  testDir: './tests/visual',
  testMatch: '**/*.pw.ts',
  outputDir: './test-results/playwright',
  timeout: 240_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4318',
    url: 'http://127.0.0.1:4318',
    reuseExistingServer: false,
    timeout: 120_000,
  },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: preview,
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mobile-320-zh-TW', use: { viewport: { width: 320, height: 740 } } },
    { name: 'mobile-390-en-US', use: { viewport: { width: 390, height: 844 } } },
    { name: 'mobile-430-ja-JP', use: { viewport: { width: 430, height: 932 } } },
    { name: 'mobile-430-ko-KR', use: { viewport: { width: 430, height: 932 } } },
    { name: 'mobile-390-zh-TW-text-200', use: { viewport: { width: 390, height: 844 } } },
    { name: 'mobile-390-zh-CN-text-200', use: { viewport: { width: 390, height: 844 } } },
    { name: 'mobile-390-en-US-text-200', use: { viewport: { width: 390, height: 844 } } },
    { name: 'mobile-430-ja-JP-text-200', use: { viewport: { width: 430, height: 932 } } },
    { name: 'mobile-390-de-DE-text-200', use: { viewport: { width: 390, height: 844 } } },
    { name: 'mobile-430-fr-FR-text-200', use: { viewport: { width: 430, height: 932 } } },
    { name: 'tablet-768-zh-CN', use: { viewport: { width: 768, height: 1024 } } },
    { name: 'tablet-768-de-DE', use: { viewport: { width: 768, height: 1024 } } },
    { name: 'desktop-1024-fr-FR', use: { viewport: { width: 1024, height: 768 } } },
    { name: 'desktop-1024-ko-KR-text-200', use: { viewport: { width: 1024, height: 768 } } },
  ],
})
