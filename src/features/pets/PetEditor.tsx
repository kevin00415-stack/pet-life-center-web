import { useEffect, useState } from 'react'
import { Trash } from '@phosphor-icons/react'
import type { Pet } from '../../domain'
import { useTranslation } from '../../i18n/translations'

type Props = { pet?: Pet; onClose: () => void; onSave: (pet: Pet) => Promise<void>; onDelete?: (pet: Pet) => Promise<void>; onCreateNew?: () => void }

export default function PetEditor({ pet, onClose, onSave, onDelete, onCreateNew }: Props) {
  const { t } = useTranslation()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [])

  async function submit(formData: FormData) {
    setSaving(true)
    setSaveError('')
    const species = String(formData.get('species'))
    try {
      await onSave({
        id: pet?.id || crypto.randomUUID(),
        name: String(formData.get('name')),
        species,
        birthDate: String(formData.get('birthDate') || ''),
        avatar: pet?.avatar || (species === t('speciesCat') ? '🐱' : species === t('speciesRabbit') ? '🐰' : species === t('speciesBird') ? '🐦' : '🐶'),
        avatarPhoto: pet?.avatarPhoto,
        avatarMimeType: pet?.avatarMimeType,
        avatarPosition: pet?.avatarPosition,
        coverPhoto: pet?.coverPhoto,
        coverMimeType: pet?.coverMimeType,
        coverPosition: pet?.coverPosition,
        coverMediaId: pet?.coverMediaId,
        microchipNumber: String(formData.get('microchipNumber') || ''),
        microchipStatus: String(formData.get('microchipStatus') || t('microchipStatusNotImplanted')),
        lastScanDate: String(formData.get('lastScanDate') || ''),
        emergencyContact: String(formData.get('emergencyContact') || ''),
        vetHospital: String(formData.get('vetHospital') || ''),
        medicalNotes: String(formData.get('medicalNotes') || ''),
      })
    } catch {
      setSaveError(t('loadFailed'))
    } finally {
      setSaving(false)
    }
  }

  return <div className="sheet-backdrop"><section className="editor-sheet pet-editor"><header><div><span>LOCAL PET PROFILE</span><h2>{pet ? t('editPetProfile') : t('createMyPet')}</h2></div><div className="pet-editor-header-actions">{pet && onCreateNew && <button type="button" className="pet-editor-add" onClick={onCreateNew}>{t('addPet')}</button>}<button className="close" type="button" onClick={onClose}>×</button></div></header><form action={submit}>
    {saveError && <p className="field-error photo-error">{saveError}</p>}
    {/* 🐶 Basic Information */}
    <div className="cozy-editor-card card-basic premium-editor-card">
      <h3>🐶 {t('coreBasicInfo')}</h3>
      <div className="two-fields">
        <label className="required-field">{t('nameRequired')}
          <input name="name" defaultValue={pet?.name} required placeholder={t('placeholderHaji')} style={{ fontSize: '16px', padding: '10px 12px', borderLeft: '4px solid var(--honey)' }} />
        </label>
        <label>{t('speciesLabel')}
          <select name="species" defaultValue={pet?.species || t('speciesDog')} style={{ fontSize: '16px', padding: '10px 12px' }}>
            <option>{t('speciesDog')}</option>
            <option>{t('speciesCat')}</option>
            <option>{t('speciesRabbit')}</option>
            <option>{t('speciesBird')}</option>
            <option>{t('speciesOther')}</option>
          </select>
        </label>
      </div>
      <label>{t('birthDateOptional')}
        <input type="date" name="birthDate" defaultValue={pet?.birthDate} style={{ fontSize: '16px', padding: '10px 12px' }} />
      </label>
    </div>

    {/* 💉 Medical Information */}
    <div className="cozy-editor-card card-medical">
      <h3>{t('medicalAndMicrochipInfo')}</h3>
      <div className="two-fields">
        <label>{t('microchipNumberOptional')}
          <input name="microchipNumber" defaultValue={pet?.microchipNumber} placeholder={t('microchipNumberPlaceholder')} style={{ fontSize: '16px', padding: '10px 12px' }} />
        </label>
        <label>{t('microchipRegistrationStatus')}
          <select name="microchipStatus" defaultValue={pet?.microchipStatus || t('microchipStatusNotImplanted')} style={{ fontSize: '16px', padding: '10px 12px' }}>
            <option>{t('microchipStatusRegistered')}</option>
            <option>{t('microchipStatusNotRegistered')}</option>
            <option>{t('microchipStatusNotImplanted')}</option>
          </select>
        </label>
      </div>
      <label>{t('lastScanDateOptional')}
        <input type="date" name="lastScanDate" defaultValue={pet?.lastScanDate} style={{ fontSize: '16px', padding: '10px 12px' }} />
      </label>
      <label>{t('vetHospitalOptional')}
        <input name="vetHospital" defaultValue={pet?.vetHospital} placeholder={t('placeholderVetHospital')} style={{ fontSize: '16px', padding: '10px 12px' }} />
      </label>
    </div>

    {/* 📞 Emergency */}
    <div className="cozy-editor-card card-emergency">
      <h3>{t('emergencyContactTitle')}</h3>
      <label>{t('emergencyContactOptional')}
        <input name="emergencyContact" defaultValue={pet?.emergencyContact} placeholder={t('placeholderEmergencyContact')} style={{ fontSize: '16px', padding: '10px 12px' }} />
      </label>
    </div>

    {/* 📝 Notes */}
    <div className="cozy-editor-card card-notes">
      <h3>📝 {t('notesAndAllergies')}</h3>
      <label>{t('medicalNotesOptional')}
        <textarea name="medicalNotes" defaultValue={pet?.medicalNotes} placeholder={t('placeholderMedicalNotes')} style={{ fontSize: '16px', padding: '10px 12px', minHeight: '90px', fontFamily: 'inherit', lineHeight: '1.5' }} />
      </label>
    </div>

    <div className="privacy-note" style={{ fontSize: '13px', color: '#888', margin: '14px 0', textAlign: 'center' }}>{t('deviceOnlySaveHint')}</div>

    <button className="save-reminder" disabled={saving} style={{ fontSize: '17px', padding: '14px', borderRadius: '12px', fontWeight: 'bold' }}>
      {saving ? t('savingDiaryBtn') : t('savePetProfile')}
    </button>

    {pet && onDelete && (
      <button type="button" className="delete-pet" onClick={() => void onDelete(pet).catch(() => undefined)} style={{ marginTop: '16px', padding: '12px', borderRadius: '10px', fontSize: '14px' }}>
        <Trash /> {t('deletePetAndRecords')}
      </button>
    )}
  </form></section></div>
}
