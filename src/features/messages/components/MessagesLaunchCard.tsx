import { ChatCircleDots } from '@phosphor-icons/react'
import { GuardianButton } from '../../../components/GuardianButton'
import { useTranslation } from '../../../i18n/translations'

export function MessagesLaunchCard({ onOpen = () => { window.location.hash = '#/messages' } }: { onOpen?: () => void }) {
  const { t } = useTranslation()
  return <section className="messages-launch-card">
    <ChatCircleDots size={28} weight="duotone" aria-hidden="true" />
    <div><h3>{t('homeActionMessages')}</h3><p>{t('privateChatDesc')}</p></div>
    <GuardianButton variant="primary" onClick={onOpen}>{t('homeActionMessages')}</GuardianButton>
  </section>
}
