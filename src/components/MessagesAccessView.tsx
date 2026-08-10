import { CaretLeft, LockKey } from '@phosphor-icons/react'
import { PrivateChatView } from '../community/components/PrivateChatView'
import { useTranslation } from '../i18n/translations'

export function MessagesAccessView({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation()
  return (
    <section className="messages-access-page" data-testid="messages-access-page">
      <header className="messages-access-header">
        <button type="button" onClick={onBack} aria-label={t('reminderBackDashboard')}><CaretLeft size={21} /></button>
        <div><span className="eyebrow">GUARDIAN OS</span><h1>{t('homeActionMessages')}</h1></div>
      </header>
      <div className="messages-boundary-note" role="note">
        <LockKey size={19} weight="duotone" />
        <p><b>{t('privateChatPre')}</b><span>{t('privateChatDesc')}</span></p>
      </div>
      <PrivateChatView isMock={true} />
    </section>
  )
}
