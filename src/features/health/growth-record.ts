import type { GrowthRecord } from '../../domain'

export function growthRecordFromForm(
  formData: FormData,
  petId: string,
  existing?: GrowthRecord,
  createId: () => string = () => crypto.randomUUID(),
  now = Date.now(),
): GrowthRecord {
  const optionalNumber = (name: string) => {
    const raw = String(formData.get(name) || '').trim()
    return raw === '' ? undefined : Number(raw)
  }
  return {
    id: existing?.id || createId(), petId, date: String(formData.get('date')), weightKg: Number(formData.get('weightKg')),
    bodyLengthCm: optionalNumber('bodyLengthCm'), chestCm: optionalNumber('chestCm'), neckCm: optionalNumber('neckCm'),
    note: String(formData.get('note') || ''), createdAt: existing?.createdAt || now,
  }
}
