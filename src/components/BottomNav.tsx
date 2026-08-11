import { BookOpen, DotsThree, Heartbeat, House, ShieldCheck } from '@phosphor-icons/react'
import { useTranslation } from '../i18n/translations'

export type View =
  | 'care'
  | 'life'
  | 'memories'
  | 'album'
  | 'calendar'
  | 'records-new'
  | 'weather'
  | 'life-timeline'
  | 'health'
  | 'health-timeline'
  | 'guardian'
  | 'event'
  | 'medical'
  | 'messages'
  | 'more'
  | 'settings'

export type PrimaryView = 'care' | 'life' | 'health' | 'guardian' | 'more'

function primaryViewFor(view: View): PrimaryView {
  if (view === 'memories' || view === 'album' || view === 'calendar' || view === 'records-new' || view === 'life-timeline') return 'life'
  if (view === 'weather' || view === 'health-timeline') return 'health'
  if (view === 'event' || view === 'medical') return 'guardian'
  if (view === 'messages') return 'guardian'
  if (view === 'settings') return 'more'
  return view
}

interface BottomNavProps {
  active: View
  onChange: (view: View) => void
}

export function BottomNav({ active, onChange }: BottomNavProps) {
  const { t } = useTranslation()
  const primary = primaryViewFor(active)

  return (
    <nav className="bottom-nav" aria-label={t('navPrimaryAria')}>
      <button className={primary === 'care' ? 'active' : ''} onClick={() => onChange('care')}>
        <i><House size={22} weight={primary === 'care' ? 'fill' : 'regular'} /></i><span>{t('navToday')}</span>
      </button>
      <button className={primary === 'life' ? 'active' : ''} onClick={() => onChange('life')}>
        <i><BookOpen size={22} weight={primary === 'life' ? 'fill' : 'regular'} /></i><span>{t('navLife')}</span>
      </button>
      <button className={primary === 'health' ? 'active' : ''} onClick={() => onChange('health')}>
        <i><Heartbeat size={22} weight={primary === 'health' ? 'fill' : 'regular'} /></i><span>{t('navHealth')}</span>
      </button>
      <button className={primary === 'guardian' ? 'active' : ''} onClick={() => onChange('guardian')}>
        <i><ShieldCheck size={22} weight={primary === 'guardian' ? 'fill' : 'regular'} /></i><span>{t('navGuardian')}</span>
      </button>
      <button className={primary === 'more' ? 'active' : ''} onClick={() => onChange('more')}>
        <i><DotsThree size={22} weight="bold" /></i><span>{t('navMore')}</span>
      </button>
    </nav>
  )
}
