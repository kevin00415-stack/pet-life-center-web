import { useState } from 'react'
import type { CareReminder, ChecklistItem } from '../../domain'
import { useTranslation } from '../../i18n/translations'

type Props = { reminder: CareReminder; onClose: () => void; onSave: (reminder: CareReminder) => Promise<void> }

export default function VetVisitPanel({ reminder, onClose, onSave }: Props) {
  const { t } = useTranslation()
  const [preparationItems, setPreparationItems] = useState(reminder.vetVisit?.preparationItems || [])
  const [questions, setQuestions] = useState(reminder.vetVisit?.questions || [])
  const [diagnosis, setDiagnosis] = useState(reminder.vetVisit?.diagnosis || '')
  const [instructions, setInstructions] = useState(reminder.vetVisit?.instructions || '')
  const [prescription, setPrescription] = useState(reminder.vetVisit?.prescription || '')
  const [nextVisitDate, setNextVisitDate] = useState(reminder.vetVisit?.nextVisitDate || '')
  const [saving, setSaving] = useState(false)

  const toggle = (items: ChecklistItem[], setItems: (items: ChecklistItem[]) => void, id: string) => setItems(items.map((item) => item.id === id ? { ...item, completed: !item.completed } : item))
  async function save() {
    setSaving(true)
    try {
      await onSave({ ...reminder, vetVisit: { preparationItems, questions, diagnosis, instructions, prescription, nextVisitDate, updatedAt: Date.now() } })
    } catch {
      // The parent reports the storage error through the existing app toast.
    } finally {
      setSaving(false)
    }
  }

  return <div className="sheet-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose() }}><section className="editor-sheet vet-panel" role="dialog" aria-modal="true"><header><div><span>OFFLINE VET VISIT</span><h2>{reminder.title}</h2></div><button className="close" onClick={onClose}>×</button></header>
    <div className="visit-date"><i>✚</i><span><b>{reminder.startDate}・{reminder.time}</b><small>{t('vetLocalOnly')}</small></span></div>
    <section><h3>{t('vetPreparation')}</h3>{preparationItems.length ? <div className="visit-checklist">{preparationItems.map((item) => <label key={item.id} className={item.completed ? 'checked' : ''}><input type="checkbox" checked={item.completed} onChange={() => toggle(preparationItems, setPreparationItems, item.id)} /><span>{item.text}</span></label>)}</div> : <p className="visit-empty">{t('vetPreparationEmpty')}</p>}</section>
    <section><h3>{t('vetQuestions')}</h3>{questions.length ? <div className="visit-checklist questions">{questions.map((item) => <label key={item.id} className={item.completed ? 'checked' : ''}><input type="checkbox" checked={item.completed} onChange={() => toggle(questions, setQuestions, item.id)} /><span>{item.text}</span></label>)}</div> : <p className="visit-empty">{t('vetQuestionsEmpty')}</p>}</section>
    <section className="post-visit"><h3>{t('vetAfterVisit')}</h3><label>{t('vetDiagnosis')}<textarea value={diagnosis} onChange={(event) => setDiagnosis(event.target.value)} placeholder={t('vetDiagnosisPlaceholder')} /></label><label>{t('vetInstructions')}<textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder={t('vetInstructionsPlaceholder')} /></label><label>{t('vetPrescription')}<textarea value={prescription} onChange={(event) => setPrescription(event.target.value)} placeholder={t('vetPrescriptionPlaceholder')} /></label><label>{t('vetNextVisit')}<input type="date" value={nextVisitDate} onChange={(event) => setNextVisitDate(event.target.value)} /></label></section>
    <button className="save-reminder" onClick={() => void save()} disabled={saving}>{saving ? t('saving') : t('vetSave')}</button>
  </section></div>
}
