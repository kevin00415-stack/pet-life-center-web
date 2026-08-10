import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

const read = (path: string) => readFileSync(path, 'utf8')

describe('P0 release packaging contract', () => {
  test('keeps the PWA manifest portable under a hosting subpath', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest')) as {
      start_url: string
      scope: string
      icons: Array<{ src: string }>
    }
    expect(manifest.start_url).toBe('./')
    expect(manifest.scope).toBe('./')
    expect(manifest.icons.every((icon) => icon.src.startsWith('./'))).toBe(true)
  })

  test('builds service-worker assets from the registration scope', () => {
    const worker = read('public/sw.js')
    expect(worker).toContain('self.registration.scope')
    expect(worker).toContain('NAVIGATION_FALLBACK')
    expect(worker).not.toMatch(/const APP_SHELL = \['\//)
  })

  test('keeps App and Public Website navigation inside the configured base path', () => {
    const main = read('src/main.tsx')
    const website = read('src/public-site/PublicWebsite.tsx')
    const settings = read('src/SettingsPage.tsx')
    expect(main).toContain('import.meta.env.BASE_URL')
    expect(main).toContain('currentPath.slice(basePath.length)')
    expect(website).not.toMatch(/href="\/(?:website)?"/)
    expect(settings).toContain('import.meta.env.BASE_URL')
  })

  test('declares native permissions and disables unapproved Android cloud backup', () => {
    const android = read('android/app/src/main/AndroidManifest.xml')
    expect(android).toContain('android:allowBackup="false"')
    expect(android).toContain('android.permission.ACCESS_COARSE_LOCATION')
    expect(android).not.toContain('android.permission.ACCESS_FINE_LOCATION')
    expect(android).not.toMatch(/READ_(?:EXTERNAL_STORAGE|MEDIA_IMAGES|MEDIA_VIDEO)/)
    expect(android).not.toContain('android.permission.ACCESS_BACKGROUND_LOCATION')
    expect(android).toContain('android.permission.RECORD_AUDIO')
    expect(android).toContain('android.permission.POST_NOTIFICATIONS')

    const ios = read('ios/App/App/Info.plist')
    expect(ios).toContain('NSLocationWhenInUseUsageDescription')
    expect(ios).toContain('NSCameraUsageDescription')
    expect(ios).toContain('NSMicrophoneUsageDescription')
    expect(ios).toContain('NSPhotoLibraryUsageDescription')
    expect(ios).not.toContain('UIBackgroundModes')
  })

  test('keeps deferred source while excluding it from strict P0 runtime routes and navigation', () => {
    const app = read('src/App.tsx')
    const home = read('src/features/home/CareHomeView.tsx')
    const nav = read('src/components/BottomNav.tsx')
    expect(app).not.toMatch(/#\/(?:relax|senior|visual-comparison|community)/)
    expect(home).not.toMatch(/setView\('(?:relax|senior|visual-comparison)'\)/)
    expect(nav).not.toMatch(/'relax'|'senior'|'visual-comparison'|'community'/)
    expect(() => read('src/RelaxPage.tsx')).not.toThrow()
    expect(() => read('src/components/SeniorCareView.tsx')).not.toThrow()
    expect(() => read('src/components/VisualComparisonView.tsx')).not.toThrow()
    expect(() => read('src/community/CommunityHome.tsx')).not.toThrow()
  })

  test.each(['en', 'zh-Hant', 'ja', 'ko'])('ships the %s iOS permission localization', (locale) => {
    const strings = read(`ios/App/App/${locale}.lproj/InfoPlist.strings`)
    expect(strings).toContain('NSLocationWhenInUseUsageDescription')
    expect(strings).toContain('NSCameraUsageDescription')
    expect(strings).toContain('NSMicrophoneUsageDescription')
    expect(strings).toContain('NSPhotoLibraryUsageDescription')
  })
})
