import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Camera, FilmStrip, Plus, Trash, Sparkle, Heart } from '@phosphor-icons/react'
import type { MemoryEntry, MemoryMood, MemoryPhoto, MemoryVideo, Pet } from '../../domain'
import { localDateKey } from '../../domain'
import { prepareLocalPhoto } from '../../local-photo'
import { interpolate, useTranslation } from '../../i18n/translations'
import { formatDate, formatNumber } from '../../i18n/formatters'
import { createEnvironmentSnapshot, EnvironmentSnapshotView, type WeatherContextState } from '../weather'
import type { TranslationKeys } from '../../i18n/zh-TW'
import { parseJournalStats, serializeJournalStats } from './journal-stats'

type Props = { pet?: Pet; memories: MemoryEntry[]; weatherContext: WeatherContextState; initialMode?: 'list' | 'new'; initialContext?: 'water' | 'sleep'; onBack: () => void; onSave: (memory: MemoryEntry) => Promise<void>; onDelete: (memory: MemoryEntry) => Promise<void> }
const moodKeys: Record<MemoryMood, 'moodHappy' | 'moodCalm' | 'moodFunny' | 'moodBrave' | 'moodMiss'> = { happy: 'moodHappy', calm: 'moodCalm', funny: 'moodFunny', brave: 'moodBrave', miss: 'moodMiss' }
const moodIcons: Record<MemoryMood, string> = { happy: '☀', calm: '☁', funny: '☺', brave: '★', miss: '♡' }
const legacyOptionKeys: Record<string, TranslationKeys> = {
  '😋 正常': 'journalOptionNormal', '🧊 食慾差': 'journalOptionLowAppetite', '🍖 旺盛': 'journalOptionStrong', '🛑 禁食': 'journalOptionFasting', '💧 正常': 'journalOptionNormal', '🥛 喝水少': 'journalOptionLowWater', '🥤 喝水多': 'journalOptionHighWater', '🐕 活力充沛': 'journalOptionEnergetic', '💤 正常安靜': 'journalOptionCalm', '🛌 休息': 'journalOptionResting', '😴 熟睡': 'journalOptionDeepSleep', '🌀 易醒易驚': 'journalOptionRestlessSleep', '🌟 穩定': 'journalOptionStable', '🚽 尿量正常': 'journalOptionUrineNormal', '🧻 頻尿': 'journalOptionFrequentUrination', '❌ 無排尿': 'journalOptionNoUrination', '💩 便便正常': 'journalOptionStoolNormal', '💧 軟便拉稀': 'journalOptionDiarrhea', '🪨 便秘': 'journalOptionConstipation', '🟢 無嘔吐': 'journalOptionNoVomiting', '⚠️ 嘔吐一次': 'journalOptionVomitedOnce', '🚨 頻繁嘔吐': 'journalOptionFrequentVomiting', '💊 已服藥': 'journalOptionMedicationTaken', '❌ 未服藥': 'journalOptionMedicationMissed', '➖ 免服藥': 'journalOptionNoMedication', '✨ 精神極佳': 'journalOptionExcellent', '🥀 疲憊': 'journalOptionTired', '🦠 搔癢': 'journalOptionItchy', '🩺 穩定': 'journalOptionStable',
}
type JournalOption = { value: string; icon: string; key: TranslationKeys }
const journalOptions: Record<'appetite' | 'water' | 'exercise' | 'sleep' | 'urination' | 'defecation' | 'vomiting' | 'medication' | 'body', JournalOption[]> = {
  appetite: [
    { value: 'APPETITE_NORMAL', icon: '😋', key: 'journalOptionNormal' }, { value: 'APPETITE_LOW', icon: '🧊', key: 'journalOptionLowAppetite' },
    { value: 'APPETITE_STRONG', icon: '🍖', key: 'journalOptionStrong' }, { value: 'APPETITE_FASTING', icon: '🛑', key: 'journalOptionFasting' },
  ],
  water: [
    { value: 'WATER_NORMAL', icon: '💧', key: 'journalOptionNormal' }, { value: 'WATER_LOW', icon: '🥛', key: 'journalOptionLowWater' },
    { value: 'WATER_HIGH', icon: '🥤', key: 'journalOptionHighWater' },
  ],
  exercise: [
    { value: 'EXERCISE_ENERGETIC', icon: '🐕', key: 'journalOptionEnergetic' }, { value: 'EXERCISE_CALM', icon: '💤', key: 'journalOptionCalm' },
    { value: 'EXERCISE_RESTING', icon: '🛌', key: 'journalOptionResting' },
  ],
  sleep: [
    { value: 'SLEEP_DEEP', icon: '😴', key: 'journalOptionDeepSleep' }, { value: 'SLEEP_RESTLESS', icon: '🌀', key: 'journalOptionRestlessSleep' },
    { value: 'SLEEP_STABLE', icon: '🌟', key: 'journalOptionStable' },
  ],
  urination: [
    { value: 'URINATION_NORMAL', icon: '🚽', key: 'journalOptionUrineNormal' }, { value: 'URINATION_FREQUENT', icon: '🧻', key: 'journalOptionFrequentUrination' },
    { value: 'URINATION_NONE', icon: '❌', key: 'journalOptionNoUrination' },
  ],
  defecation: [
    { value: 'DEFECATION_NORMAL', icon: '💩', key: 'journalOptionStoolNormal' }, { value: 'DEFECATION_DIARRHEA', icon: '💧', key: 'journalOptionDiarrhea' },
    { value: 'DEFECATION_CONSTIPATION', icon: '🪨', key: 'journalOptionConstipation' },
  ],
  vomiting: [
    { value: 'VOMITING_NONE', icon: '🟢', key: 'journalOptionNoVomiting' }, { value: 'VOMITING_ONCE', icon: '⚠️', key: 'journalOptionVomitedOnce' },
    { value: 'VOMITING_FREQUENT', icon: '🚨', key: 'journalOptionFrequentVomiting' },
  ],
  medication: [
    { value: 'MEDICATION_TAKEN', icon: '💊', key: 'journalOptionMedicationTaken' }, { value: 'MEDICATION_MISSED', icon: '❌', key: 'journalOptionMedicationMissed' },
    { value: 'MEDICATION_NONE', icon: '➖', key: 'journalOptionNoMedication' },
  ],
  body: [
    { value: 'BODY_EXCELLENT', icon: '✨', key: 'journalOptionExcellent' }, { value: 'BODY_TIRED', icon: '🥀', key: 'journalOptionTired' },
    { value: 'BODY_ITCHY', icon: '🦠', key: 'journalOptionItchy' }, { value: 'BODY_STABLE', icon: '🩺', key: 'journalOptionStable' },
  ],
}
const canonicalOptionByValue = new Map(Object.values(journalOptions).flat().map((option) => [option.value, option]))
const MAX_VIDEO_BYTES = 150 * 1024 * 1024

const PhotoThumb = memo(function PhotoThumb({ photo }: { photo: MemoryPhoto }) {
  const { t } = useTranslation()
  const [url, setUrl] = useState('')
  useEffect(() => { const next = URL.createObjectURL(photo.blob); setUrl(next); return () => URL.revokeObjectURL(next) }, [photo])
  return url ? <img src={url} alt={photo.name || t('memoryPhotoAlt')} /> : null
})

const VideoPlayer = memo(function VideoPlayer({ video, compact = false }: { video: MemoryVideo; compact?: boolean }) {
  const { t } = useTranslation()
  const [url, setUrl] = useState('')
  useEffect(() => { const next = URL.createObjectURL(video.blob); setUrl(next); return () => URL.revokeObjectURL(next) }, [video])
  return url ? <video className={compact ? 'compact' : ''} src={url} controls preload="metadata" playsInline aria-label={video.name || t('memoryVideoAria')} /> : null
})

async function optimizePhoto(file: File): Promise<MemoryPhoto> {
  const blob = await prepareLocalPhoto(file)
  return { id: crypto.randomUUID(), blob, mimeType: blob.type, name: file.name }
}

export default function MemoriesPage({ pet, memories, weatherContext, initialMode = 'list', initialContext, onBack, onSave, onDelete }: Props) {
  const { t, locale } = useTranslation()
  const moods: Array<[MemoryMood, string, string]> = (Object.keys(moodKeys) as MemoryMood[]).map((value) => [value, t(moodKeys[value]), moodIcons[value]])
  const displayOption = (value: string) => {
    const canonical = canonicalOptionByValue.get(value)
    if (canonical) return `${canonical.icon} ${t(canonical.key)}`
    return legacyOptionKeys[value] ? `${value.split(' ')[0]} ${t(legacyOptionKeys[value])}` : value
  }
  const [editing, setEditing] = useState(initialMode === 'new')
  const waterContextRef = useRef<HTMLDivElement>(null)
  const sleepContextRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (initialMode === 'new') setEditing(true)
  }, [initialMode, initialContext])

  useEffect(() => {
    if (!editing || !initialContext) return
    const frame = window.requestAnimationFrame(() => {
      const target = initialContext === 'water' ? waterContextRef.current : sleepContextRef.current
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'center' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [editing, initialContext])

  // Custom Visual Journal States
  const [mood, setMood] = useState<MemoryMood>('happy')
  const [appetite, setAppetite] = useState('APPETITE_NORMAL')
  const [water, setWater] = useState('WATER_NORMAL')
  const [exercise, setExercise] = useState('EXERCISE_ENERGETIC')
  const [sleep, setSleep] = useState('SLEEP_DEEP')
  const [urination, setUrination] = useState('URINATION_NORMAL')
  const [defecation, setDefecation] = useState('DEFECATION_NORMAL')
  const [vomiting, setVomiting] = useState('VOMITING_NONE')
  const [medication, setMedication] = useState('MEDICATION_TAKEN')
  const [body, setBody] = useState('BODY_EXCELLENT')

  const [photos, setPhotos] = useState<MemoryPhoto[]>([])
  const [videos, setVideos] = useState<MemoryVideo[]>([])
  const [mediaError, setMediaError] = useState('')
  const [saving, setSaving] = useState(false)
  const entries = useMemo(() => memories.filter((memory) => memory.petId === pet?.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [memories, pet?.id])

  async function submit(formData: FormData) {
    if (!pet) return
    setSaving(true)

    // Construct the structured serialized stats string inside note
    const statsBlock = serializeJournalStats({ appetite, water, exercise, sleep, urination, defecation, vomiting, medication, body })

    const rawNote = String(formData.get('note') || '')
    const finalNote = statsBlock + '\n' + rawNote

    setMediaError('')
    try {
      await onSave({
        id: crypto.randomUUID(),
        petId: pet.id,
        date: String(formData.get('date')),
        title: String(formData.get('title')),
        note: finalNote,
        mood,
        photos,
        videos,
        environmentSnapshot: createEnvironmentSnapshot(weatherContext),
        createdAt: Date.now()
      })

      // Reset states
      setPhotos([]); setVideos([]); setMood('happy'); setEditing(false)
      // Reset visual choices
      setAppetite('APPETITE_NORMAL')
      setWater('WATER_NORMAL')
      setExercise('EXERCISE_ENERGETIC')
      setSleep('SLEEP_DEEP')
      setUrination('URINATION_NORMAL')
      setDefecation('DEFECATION_NORMAL')
      setVomiting('VOMITING_NONE')
      setMedication('MEDICATION_TAKEN')
      setBody('BODY_EXCELLENT')
    } catch {
      setMediaError(t('loadFailed'))
    } finally {
      setSaving(false)
    }
  }

  async function addPhotos(files: FileList | null) {
    if (!files) return
    setMediaError('')
    const available = Math.max(0, 5 - photos.length)
    try {
      const added = await Promise.all(Array.from(files).slice(0, available).map(optimizePhoto))
      setPhotos((current) => [...current, ...added])
    } catch (error) {
      setMediaError(error instanceof Error ? error.message : t('photoProcessingFailed'))
    }
  }
  function addVideos(files: FileList | null) {
    if (!files) return
    setMediaError('')
    const available = Math.max(0, 2 - videos.length)
    const selected = Array.from(files).slice(0, available)
    const oversized = selected.find((file) => file.size > MAX_VIDEO_BYTES)
    if (oversized) return setMediaError(interpolate(t('videoSizeLimitNamedError'), { name: oversized.name }))
    const added = selected.map<MemoryVideo>((file) => ({ id: crypto.randomUUID(), blob: file, mimeType: file.type, name: file.name, size: file.size }))
    setVideos((current) => [...current, ...added])
  }

  return <section className="memories-page"><header className="timeline-header"><button onClick={onBack} aria-label={t('back')}>‹</button><div><span className="eyebrow">OFFLINE PET MEMORIES</span><h1>{interpolate(t('memoryPageTitle'), { pet: pet?.name || t('genericPet') })}</h1><p>{t('offlinePetMemoriesDesc')}</p></div></header>
    <button className="new-memory" onClick={() => setEditing(true)}><Plus weight="bold" />{t('recordTodayJournal')}</button>
    {entries.length ? <div className="memory-list">{entries.map((memory) => {
      const { stats, cleanNote } = parseJournalStats(memory.note)
      return (
        <article key={memory.id} className="upgraded-diary-card">
          {(memory.videos?.length || 0) > 0 && <div className="memory-videos"><VideoPlayer video={memory.videos![0]} compact />{memory.videos!.length > 1 && <span>{interpolate(t('videoCountText'), { count: formatNumber(memory.videos!.length - 1, locale) })}</span>}</div>}
          {memory.photos.length > 0 && <div className={`memory-photos count-${Math.min(3, memory.photos.length)}`}>{memory.photos.slice(0, 3).map((photo) => <PhotoThumb key={photo.id} photo={photo} />)}{memory.photos.length > 3 && <em>＋{memory.photos.length - 3}</em>}</div>}

          <div className="memory-copy">
            <div className="diary-card-header">
              <time>{formatDate(memory.date, locale, { year: 'numeric', month: 'long', day: 'numeric' })}</time>
              <span className="mood-badge">{moods.find(([value]) => value === memory.mood)?.[2]} {moods.find(([value]) => value === memory.mood)?.[1]}</span>
            </div>

            <h2>{memory.title}</h2>

            {/* Visual journal stats grid */}
            {stats && (
              <div className="visual-journal-grid">
                {stats.appetite && <span className="journal-pill"><Sparkle size={12} weight="fill" style={{color:'#d5a14e'}} /> {t('journalPillAppetite')}: {displayOption(stats.appetite)}</span>}
                {stats.water && <span className="journal-pill">🥤 {t('journalPillWater')}: {displayOption(stats.water)}</span>}
                {stats.exercise && <span className="journal-pill">🏃 {t('journalPillExercise')}: {displayOption(stats.exercise)}</span>}
                {stats.sleep && <span className="journal-pill">🌙 {t('journalPillSleep')}: {displayOption(stats.sleep)}</span>}
                {stats.urination && <span className="journal-pill">🚽 {t('journalPillUrination')}: {displayOption(stats.urination)}</span>}
                {stats.defecation && <span className="journal-pill">💩 {t('journalPillDefecation')}: {displayOption(stats.defecation)}</span>}
                {stats.vomiting && stats.vomiting !== 'VOMITING_NONE' && stats.vomiting !== '🟢 無嘔吐' && <span className="journal-pill danger-pill">⚠️ {t('journalPillVomiting')}: {displayOption(stats.vomiting)}</span>}
                {stats.medication && <span className="journal-pill">💊 {t('journalPillMedication')}: {displayOption(stats.medication)}</span>}
                {stats.body && <span className="journal-pill"><Heart size={12} weight="fill" style={{color:'#e28e83'}} /> {t('journalPillBody')}: {displayOption(stats.body)}</span>}
              </div>
            )}

            {cleanNote && <p className="clean-note-text">{cleanNote}</p>}

            {memory.environmentSnapshot && <EnvironmentSnapshotView snapshot={memory.environmentSnapshot} />}

            <button className="delete-diary-btn" onClick={() => void onDelete(memory).catch(() => undefined)}><Trash /> {t('deleteDiary')}</button>
          </div>
        </article>
      )
    })}</div> : <div className="timeline-empty"><FilmStrip size={30} /><b>{t('firstDiaryEmptyTitle')}</b><p>{t('firstDiaryEmptyDesc')}</p></div>}

    {editing && <div className="sheet-backdrop"><section className="editor-sheet memory-editor visual-journal-editor" data-journal-context={initialContext || 'general'}><header><div><span>NEW LOCAL JOURNAL</span><h2>{t('newLocalJournal')}</h2></div><button className="close" aria-label={t('close')} onClick={() => setEditing(false)}>×</button></header><form action={submit}>
      <div className="two-fields"><label>{t('dateLabel')}<input type="date" name="date" defaultValue={localDateKey()} required /></label><label>{t('diaryTitleLabel')}<input name="title" required placeholder={t('diaryTitlePlaceholder')} /></label></div>

      {/* Visual Mood Section */}
      <fieldset className="journal-fieldset"><legend>{t('todayMood')}</legend><div className="mood-picker">{moods.map(([value, label, icon]) => <button type="button" key={value} className={mood === value ? 'active' : ''} onClick={() => setMood(value)}><i>{icon}</i><span>{label}</span></button>)}</div></fieldset>

      {/* Visual logger sections with large touch targets */}
      <div className="visual-logger-container">
        <h3>{t('physiologicalMetrics')}</h3>

        {/* Appetite */}
        <div className="logger-row">
          <span className="logger-label">{t('appetiteLabel')}</span>
          <div className="logger-options">
            {journalOptions.appetite.map((option) => (
              <button type="button" key={option.value} className={appetite === option.value ? 'active' : ''} onClick={() => setAppetite(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>

        {/* Water */}
        <div className="logger-row" ref={waterContextRef} tabIndex={-1} data-testid="journal-water-context">
          <span className="logger-label">{t('waterLabel')}</span>
          <div className="logger-options">
            {journalOptions.water.map((option) => (
              <button type="button" key={option.value} className={water === option.value ? 'active' : ''} onClick={() => setWater(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>

        {/* Exercise */}
        <div className="logger-row">
          <span className="logger-label">{t('exerciseLabel')}</span>
          <div className="logger-options">
            {journalOptions.exercise.map((option) => (
              <button type="button" key={option.value} className={exercise === option.value ? 'active' : ''} onClick={() => setExercise(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>

        {/* Sleep */}
        <div className="logger-row" ref={sleepContextRef} tabIndex={-1} data-testid="journal-sleep-context">
          <span className="logger-label">{t('sleepLabel')}</span>
          <div className="logger-options">
            {journalOptions.sleep.map((option) => (
              <button type="button" key={option.value} className={sleep === option.value ? 'active' : ''} onClick={() => setSleep(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>

        {/* Urination */}
        <div className="logger-row">
          <span className="logger-label">{t('urinationLabel')}</span>
          <div className="logger-options">
            {journalOptions.urination.map((option) => (
              <button type="button" key={option.value} className={urination === option.value ? 'active' : ''} onClick={() => setUrination(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>

        {/* Defecation */}
        <div className="logger-row">
          <span className="logger-label">{t('defecationLabel')}</span>
          <div className="logger-options">
            {journalOptions.defecation.map((option) => (
              <button type="button" key={option.value} className={defecation === option.value ? 'active' : ''} onClick={() => setDefecation(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>

        {/* Vomiting */}
        <div className="logger-row">
          <span className="logger-label">{t('vomitingLabel')}</span>
          <div className="logger-options">
            {journalOptions.vomiting.map((option) => (
              <button type="button" key={option.value} className={vomiting === option.value ? 'active' : ''} onClick={() => setVomiting(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>

        {/* Medication */}
        <div className="logger-row">
          <span className="logger-label">{t('medicationLabel')}</span>
          <div className="logger-options">
            {journalOptions.medication.map((option) => (
              <button type="button" key={option.value} className={medication === option.value ? 'active' : ''} onClick={() => setMedication(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>

        {/* Body Condition */}
        <div className="logger-row">
          <span className="logger-label">{t('bodyLabel')}</span>
          <div className="logger-options">
            {journalOptions.body.map((option) => (
              <button type="button" key={option.value} className={body === option.value ? 'active' : ''} onClick={() => setBody(option.value)}>{displayOption(option.value)}</button>
            ))}
          </div>
        </div>
      </div>

      <label>{t('writeDayOptional')}<textarea name="note" placeholder={t('writeDayPlaceholder')} style={{minHeight:'100px'}} /></label>

      <fieldset className="journal-fieldset"><legend>{t('photosMax5')}</legend><label className="photo-picker"><Camera />{t('selectPhotoBtn')}<input type="file" accept="image/*" multiple onChange={(event) => void addPhotos(event.target.files)} /></label>{photos.length > 0 && <div className="photo-previews">{photos.map((photo) => <div key={photo.id}><PhotoThumb photo={photo} /><button type="button" onClick={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))}>×</button></div>)}</div>}</fieldset>

      <fieldset className="journal-fieldset"><legend>{t('videosMax2')}</legend><label className="photo-picker"><FilmStrip />{t('selectVideoBtn')}<input type="file" accept="video/*" multiple onChange={(event) => addVideos(event.target.files)} /></label>{videos.length > 0 && <div className="video-previews">{videos.map((video) => <div key={video.id}><VideoPlayer video={video} /><button type="button" onClick={() => setVideos((current) => current.filter((item) => item.id !== video.id))}>{t('remove')}</button><small>{video.name}・{formatNumber(Math.ceil(video.size / 1024 / 1024), locale)} MB</small></div>)}</div>}{mediaError && <p className="field-error">{mediaError}</p>}<p className="local-photo-note">{t('videoLimitNote')}</p></fieldset>

      <button className="save-reminder" disabled={saving}>{saving ? t('savingDiaryBtn') : t('saveDiaryBtn')}</button>
    </form></section></div>}
  </section>
}
