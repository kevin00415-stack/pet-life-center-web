import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

type SchedulePayload = { notifications: Array<{ title: string; body: string }> }
const { schedule } = vi.hoisted(() => ({ schedule: vi.fn<(payload: SchedulePayload) => Promise<void>>(async () => undefined) }))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
}))

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: vi.fn(async () => ({ display: 'granted' })),
    requestPermissions: vi.fn(async () => ({ display: 'granted' })),
    schedule,
  },
}))

import type { CareReminder, Pet } from './domain'
import { scheduleLowStockReminder, scheduleTestNotification } from './notifications'
import { setLocale } from './i18n/translations'

const pet: Pet = { id: 'pet-1', name: 'Momo', avatar: 'pet', species: 'dog' }
const reminder: CareReminder = {
  id: 'reminder-1', petId: pet.id, kind: 'medication', title: 'Heart tablet', details: '', startDate: '2026-08-09',
  time: '08:00', dailyTimes: ['08:00'], repeat: 'daily', advanceMinutes: [0], sound: 'system', enabled: true,
  completedOccurrences: [], createdAt: 1,
  medicationStock: { initialQuantity: 10, doseQuantity: 1, unit: 'TABLET', lowStockThreshold: 2 },
}

describe('localized native notifications', () => {
  beforeEach(() => schedule.mockClear())
  afterEach(() => setLocale('zh-TW'))

  test.each([
    ['zh-TW', '該補藥了', '錠'],
    ['en-US', 'Refill medication', 'tablet'],
    ['ja-JP', '薬の補充', '錠'],
    ['ko-KR', '약 보충 필요', '정제'],
  ] as const)('renders low-stock content in %s', async (locale, title, unit) => {
    setLocale(locale)
    await scheduleLowStockReminder(reminder, pet, 2)
    const notification = schedule.mock.calls[0][0].notifications[0]
    expect(notification.title).toContain(title)
    expect(notification.body).toContain(unit)
  })

  test('uses the selected app language for the diagnostic notification', async () => {
    setLocale('en-US')
    await scheduleTestNotification()
    expect(schedule.mock.calls[0][0].notifications[0]).toMatchObject({
      title: 'Pet Life・Test notification',
      body: 'Local reminders are working correctly.',
    })
  })
})
