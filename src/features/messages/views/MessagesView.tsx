import { useEffect, useState } from 'react'
import { useTranslation } from '../../../i18n/translations'
import type { Message } from '../models/messages'
import { useMessages } from '../hooks/useMessages'
import { ChatRoomView } from './ChatRoomView'
import { ConversationListView } from './ConversationListView'
import '../messages.css'

export function MessagesView({ onExit }: { onExit: () => void }) {
  const { locale } = useTranslation()
  const state = useMessages()
  const [lastMessages, setLastMessages] = useState<Map<string, Message | undefined>>(new Map())
  useEffect(() => { let active = true; void Promise.all(state.conversations.map(async (conversation) => [conversation.id, (await state.repository.listMessages(conversation.id)).at(-1)] as const)).then((entries) => { if (active) setLastMessages(new Map(entries)) }); return () => { active = false } }, [state.conversations, state.repository])
  if (state.activeConversation) return <ChatRoomView conversation={state.activeConversation} messages={state.messages} repository={state.repository} locale={locale} copy={state.copy} onBack={state.closeConversation} onSend={state.sendText} onMedia={state.sendMedia} onDeleteMessage={state.deleteMessage} onDeleteConversation={state.deleteConversation} onRetry={state.retry} />
  return <ConversationListView conversations={state.conversations} locale={locale} copy={state.copy} messagesByConversation={lastMessages} loading={state.loading} error={state.error} onBack={onExit} onOpen={state.openConversation} onCreate={state.createConversation} onRetry={() => void state.refreshConversations()} />
}
