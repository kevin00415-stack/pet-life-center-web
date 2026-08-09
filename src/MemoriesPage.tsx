import { memo, useEffect, useMemo, useState } from 'react'
import { Camera, FilmStrip, Plus, Trash, Sparkle, Heart } from '@phosphor-icons/react'
import type { MemoryEntry, MemoryMood, MemoryPhoto, MemoryVideo, Pet } from './domain'
import { localDateKey } from './domain'
import { prepareLocalPhoto } from './local-photo'
import { interpolate, useTranslation } from './i18n/translations'
import { formatDate, formatNumber } from './i18n/formatters'
import { createEnvironmentSnapshot } from './weather/weather-context'
import { EnvironmentSnapshotView } from './weather/EnvironmentSnapshotView'
import type { WeatherContextState } from './weather/weather-types'

type Props = { pet?: Pet; memories: MemoryEntry[]; weatherContext: WeatherContextState; onBack: () => void; onSave: (memory: MemoryEntry) => Promise<void>; onDelete: (memory: MemoryEntry) => Promise<void> }
const moodKeys: Record<MemoryMood, 'moodHappy' | 'moodCalm' | 'moodFunny' | 'moodBrave' | 'moodMiss'> = { happy: 'moodHappy', calm: 'moodCalm', funny: 'moodFunny', brave: 'moodBrave', miss: 'moodMiss' }
const moodIcons: Record<MemoryMood, string> = { happy: '☀', calm: '☁', funny: '☺', brave: '★', miss: '♡' }
const optionKeys: Record<string, any> = {
  '😋 正常': 'journalOptionNormal', '🧊 食慾差': 'journalOptionLowAppetite', '🍖 旺盛': 'journalOptionStrong', '🛑 禁食': 'journalOptionFasting', '💧 正常': 'journalOptionNormal', '🥛 喝水少': 'journalOptionLowWater', '🥤 喝水多': 'journalOptionHighWater', '🐕 活力充沛': 'journalOptionEnergetic', '💤 正常安靜': 'journalOptionCalm', '🛌 休息': 'journalOptionResting', '😴 熟睡': 'journalOptionDeepSleep', '🌀 易醒易驚': 'journalOptionRestlessSleep', '🌟 穩定': 'journalOptionStable', '🚽 尿量正常': 'journalOptionUrineNormal', '🧻 頻尿': 'journalOptionFrequentUrination', '❌ 無排尿': 'journalOptionNoUrination', '💩 便便正常': 'journalOptionStoolNormal', '💧 軟便拉稀': 'journalOptionDiarrhea', '🪨 便秘': 'journalOptionConstipation', '🟢 無嘔吐': 'journalOptionNoVomiting', '⚠️ 嘔吐一次': 'journalOptionVomitedOnce', '🚨 頻繁嘔吐': 'journalOptionFrequentVomiting', '💊 已服藥': 'journalOptionMedicationTaken', '❌ 未服藥': 'journalOptionMedicationMissed', '➖ 免服藥': 'journalOptionNoMedication', '✨ 精神極佳': 'journalOptionExcellent', '🥀 疲憊': 'journalOptionTired', '🦠 搔癢': 'journalOptionItchy', '🩺 穩定': 'journalOptionStable',
}
const MAX_VIDEO_BYTES = 150 * 1024 * 1024

interface JournalStats {
  appetite?: string
  water?: string
  exercise?: string
  sleep?: string
  urination?: string
  defecation?: string
  vomiting?: string
  medication?: string
  body?: string
}

function parseJournalStats(note: string): { stats: JournalStats | null; cleanNote: string } {
  if (!note) return { stats: null, cleanNote: '' }
  const marker = '--- DAILY JOURNAL STATS ---'
  const index = note.indexOf(marker)
  if (index === -1) return { stats: null, cleanNote: note }

  const endMarker = '-------------------------'
  const endIndex = note.indexOf(endMarker, index + marker.length)
  if (endIndex === -1) return { stats: null, cleanNote: note }

  const statsString = note.slice(index + marker.length, endIndex).trim()
  const cleanNote = note.slice(endIndex + endMarker.length).trim()

  const stats: JournalStats = {}
  statsString.split('|').forEach(part => {
    const [key, value] = part.split(':').map(s => s.trim())
    if (key && value) {
      if (key === 'Appetite') stats.appetite = value
      if (key === 'Water') stats.water = value
      if (key === 'Exercise') stats.exercise = value
      if (key === 'Sleep') stats.sleep = value
      if (key === 'Urination') stats.urination = value
      if (key === 'Defecation') stats.defecation = value
      if (key === 'Vomiting') stats.vomiting = value
      if (key === 'Medication') stats.medication = value
      if (key === 'Body') stats.body = value
    }
  })

  return { stats, cleanNote }
}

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

export default function MemoriesPage({ pet, memories, weatherContext, onBack, onSave, onDelete }: Props) {
  const { t, locale } = useTranslation()
  const moods: Array<[MemoryMood, string, string]> = (Object.keys(moodKeys) as MemoryMood[]).map((value) => [value, t(moodKeys[value]), moodIcons[value]])
  const displayOption = (value: string) => optionKeys[value] ? `${value.split(' ')[0]} ${t(optionKeys[value])}` : value
  const [editing, setEditing] = useState(false)

  // Custom Visual Journal States
  const [mood, setMood] = useState<MemoryMood>('happy')
  const [appetite, setAppetite] = useState('😋 正常')
  const [water, setWater] = useState('💧 正常')
  const [exercise, setExercise] = useState('🐕 活力充沛')
  const [sleep, setSleep] = useState('😴 熟睡')
  const [urination, setUrination] = useState('🚽 尿量正常')
  const [defecation, setDefecation] = useState('💩 便便正常')
  const [vomiting, setVomiting] = useState('🟢 無嘔吐')
  const [medication, setMedication] = useState('💊 已服藥')
  const [body, setBody] = useState('✨ 精神極佳')

  const [photos, setPhotos] = useState<MemoryPhoto[]>([])
  const [videos, setVideos] = useState<MemoryVideo[]>([])
  const [mediaError, setMediaError] = useState('')
  const [saving, setSaving] = useState(false)
  const entries = useMemo(() => memories.filter((memory) => memory.petId === pet?.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [memories, pet?.id])

  async function submit(formData: FormData) {
    if (!pet) return
    setSaving(true)

    // Construct the structured serialized stats string inside note
    const statsBlock = `--- DAILY JOURNAL STATS ---
Appetite: ${appetite} | Water: ${water} | Exercise: ${exercise} | Sleep: ${sleep} | Urination: ${urination} | Defecation: ${defecation} | Vomiting: ${vomiting} | Medication: ${medication} | Body: ${body}
-------------------------`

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
      setAppetite('😋 正常')
      setWater('💧 正常')
      setExercise('🐕 活力充沛')
      setSleep('😴 熟睡')
      setUrination('🚽 尿量正常')
      setDefecation('💩 便便正常')
      setVomiting('🟢 無嘔吐')
      setMedication('💊 已服藥')
      setBody('✨ 精神極佳')
    } catch {
      setMediaError('資料保存失敗，內容仍保留在畫面中，請確認裝置空間後再試。')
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
      setMediaError(error instanceof Error ? error.message : '照片處理失敗，請改選其他照片。')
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
                {stats.vomiting && stats.vomiting !== '🟢 無嘔吐' && <span className="journal-pill danger-pill">⚠️ {t('journalPillVomiting')}: {displayOption(stats.vomiting)}</span>}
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

    {editing && <div className="sheet-backdrop"><section className="editor-sheet memory-editor visual-journal-editor"><header><div><span>NEW LOCAL JOURNAL</span><h2>{t('newLocalJournal')}</h2></div><button className="close" aria-label={t('close')} onClick={() => setEditing(false)}>×</button></header><form action={submit}>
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
            {['😋 正常', '🧊 食慾差', '🍖 旺盛', '🛑 禁食'].map(opt => (
              <button type="button" key={opt} className={appetite === opt ? 'active' : ''} onClick={() => setAppetite(opt)}>{displayOption(opt)}</button>
            ))}
          </div>
        </div>

        {/* Water */}
        <div className="logger-row">
          <span className="logger-label">{t('waterLabel')}</span>
          <div className="logger-options">
            {['💧 正常', '🥛 喝水少', '🥤 喝水多'].map(opt => (
              <button type="button" key={opt} className={water === opt ? 'active' : ''} onClick={() => setWater(opt)}>{displayOption(opt)}</button>
            ))}
          </div>
        </div>

        {/* Exercise */}
        <div className="logger-row">
          <span className="logger-label">{t('exerciseLabel')}</span>
          <div className="logger-options">
            {['🐕 活力充沛', '💤 正常安靜', '🛌 休息'].map(opt => (
              <button type="button" key={opt} className={exercise === opt ? 'active' : ''} onClick={() => setExercise(opt)}>{displayOption(opt)}</button>
            ))}
          </div>
        </div>

        {/* Sleep */}
        <div className="logger-row">
          <span className="logger-label">{t('sleepLabel')}</span>
          <div className="logger-options">
            {['😴 熟睡', '🌀 易醒易驚', '🌟 穩定'].map(opt => (
              <button type="button" key={opt} className={sleep === opt ? 'active' : ''} onClick={() => setSleep(opt)}>{displayOption(opt)}</button>
            ))}
          </div>
        </div>

        {/* Urination */}
        <div className="logger-row">
          <span className="logger-label">{t('urinationLabel')}</span>
          <div className="logger-options">
            {['🚽 尿量正常', '🧻 頻尿', '❌ 無排尿'].map(opt => (
              <button type="button" key={opt} className={urination === opt ? 'active' : ''} onClick={() => setUrination(opt)}>{displayOption(opt)}</button>
            ))}
          </div>
        </div>

        {/* Defecation */}
        <div className="logger-row">
          <span className="logger-label">{t('defecationLabel')}</span>
          <div className="logger-options">
            {['💩 便便正常', '💧 軟便拉稀', '🪨 便秘'].map(opt => (
              <button type="button" key={opt} className={defecation === opt ? 'active' : ''} onClick={() => setDefecation(opt)}>{displayOption(opt)}</button>
            ))}
          </div>
        </div>

        {/* Vomiting */}
        <div className="logger-row">
          <span className="logger-label">{t('vomitingLabel')}</span>
          <div className="logger-options">
            {['🟢 無嘔吐', '⚠️ 嘔吐一次', '🚨 頻繁嘔吐'].map(opt => (
              <button type="button" key={opt} className={vomiting === opt ? 'active' : ''} onClick={() => setVomiting(opt)}>{displayOption(opt)}</button>
            ))}
          </div>
        </div>

        {/* Medication */}
        <div className="logger-row">
          <span className="logger-label">{t('medicationLabel')}</span>
          <div className="logger-options">
            {['💊 已服藥', '❌ 未服藥', '➖ 免服藥'].map(opt => (
              <button type="button" key={opt} className={medication === opt ? 'active' : ''} onClick={() => setMedication(opt)}>{displayOption(opt)}</button>
            ))}
          </div>
        </div>

        {/* Body Condition */}
        <div className="logger-row">
          <span className="logger-label">{t('bodyLabel')}</span>
          <div className="logger-options">
            {['✨ 精神極佳', '🥀 疲憊', '🦠 搔癢', '🩺 穩定'].map(opt => (
              <button type="button" key={opt} className={body === opt ? 'active' : ''} onClick={() => setBody(opt)}>{displayOption(opt)}</button>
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
