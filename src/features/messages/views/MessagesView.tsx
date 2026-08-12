import { useEffect, useState } from 'react'
import { useTranslation } from '../../../i18n/translations'
import { GuardianAuthGate } from '../../auth/GuardianAuthGate'
import { guardianAuthService } from '../../auth/GuardianAuthService'
import { useGuardianAuth } from '../../auth/useGuardianAuth'
import type { Message } from '../models/messages'
import { useMessages } from '../hooks/useMessages'
import { ChatRoomView } from './ChatRoomView'
import { ConversationListView } from './ConversationListView'
import { MessagesTranslationPreview } from './MessagesTranslationPreview'
import '../messages.css'

export function MessagesView({ onExit }: { onExit: () => void }) {
  const { locale } = useTranslation()
  const auth = useGuardianAuth()
  const localFixture = import.meta.env.DEV && new URLSearchParams(location.search).get('guardianMessagesFixture') === 'local'
  if (import.meta.env.DEV && new URLSearchParams(location.search).get('guardianTranslationPreview') === 'fixture') return <MessagesTranslationPreview onExit={onExit} />
  if (localFixture) return <AuthenticatedMessagesView locale={locale} userId="00000000-0000-4000-8000-000000000001" enableRemote={false} onExit={onExit} />
  if (auth.loading) return <section className="messages-page"><div className="messages-empty" aria-busy="true">Guardian Account</div></section>
  if (!auth.user) return <GuardianAuthGate state={auth} locale={locale} onBack={onExit} />
  return <AuthenticatedMessagesView locale={locale} userId={auth.user.id} onExit={onExit} />
}

function AuthenticatedMessagesView({ locale, userId, enableRemote = true, onExit }: { locale: ReturnType<typeof useTranslation>['locale']; userId: string; enableRemote?: boolean; onExit: () => void }) {
  const state = useMessages(userId, enableRemote)
  const [lastMessages, setLastMessages] = useState<Map<string, Message | undefined>>(new Map())
  const connectionLabel = state.realtimeAvailable ? 'Private realtime · authenticated' : state.copy.offline
  useEffect(() => { let active = true; void Promise.all(state.conversations.map(async (conversation) => [conversation.id, (await state.repository.listMessages(conversation.id)).at(-1)] as const)).then((entries) => { if (active) setLastMessages(new Map(entries)) }); return () => { active = false } }, [state.conversations, state.repository])
  if (state.activeConversation) return <ChatRoomView connectionLabel={connectionLabel} conversation={state.activeConversation} messages={state.messages} repository={state.repository} locale={locale} copy={state.copy} onBack={state.closeConversation} onSend={state.sendText} onMedia={state.sendMedia} onDeleteMessage={state.deleteMessage} onDeleteConversation={state.deleteConversation} onRetry={state.retry} />
  return <ConversationListView connectionLabel={connectionLabel} conversations={state.conversations} pendingInvites={state.pendingInvites} locale={locale} copy={state.copy} inviteCopy={state.inviteCopy} messagesByConversation={lastMessages} loading={state.loading} error={state.error} onBack={onExit} onOpen={state.openConversation} onCreate={state.createConversation} onRespondToInvite={state.respondToInvite} onRetry={() => void state.refreshConversations()} onSignOut={() => void guardianAuthService.signOut()} />
}
