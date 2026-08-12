import { CaretLeft, DotsThree, Trash } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { GuardianButton, GuardianIconButton } from '../../../components/GuardianButton'
import type { AppLocale } from '../../../i18n/translations'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { MessageBubble } from '../components/MessageBubble'
import { MessageComposer } from '../components/MessageComposer'
import type { Conversation, Message } from '../models/messages'
import type { MessagesRepository } from '../repository/MessagesRepository'

function dayKey(timestamp: number) { const date = new Date(timestamp); return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` }

export function ChatRoomView({ conversation, messages, repository, locale, copy, connectionLabel, onBack, onSend, onMedia, onDeleteMessage, onDeleteConversation, onRetry }: { conversation: Conversation; messages: Message[]; repository: MessagesRepository; locale: AppLocale; copy: Record<string, string>; connectionLabel: string; onBack: () => void; onSend: (text: string) => Promise<void>; onMedia: (type: 'image' | 'video' | 'file', file: File) => Promise<void>; onDeleteMessage: (id: string) => Promise<void>; onDeleteConversation: () => Promise<void>; onRetry: () => Promise<void> }) {
  const [more, setMore] = useState(false); const [deleteConversation, setDeleteConversation] = useState(false); const [deleteMessageId, setDeleteMessageId] = useState('')
  const groups = useMemo(() => { const result: Array<{ day: string; message: Message }> = []; for (const message of messages) result.push({ day: dayKey(message.createdAt), message }); return result }, [messages])
  const dateLabel = (timestamp: number) => { const today = dayKey(Date.now()); const yesterday = dayKey(Date.now() - 86_400_000); const key = dayKey(timestamp); return key === today ? copy.today : key === yesterday ? copy.yesterday : new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(timestamp) }
  return <section className="messages-page chat-room-page" data-testid="messages-chat-room">
    <header className="chat-topbar"><GuardianIconButton onClick={onBack} aria-label={copy.back}><CaretLeft size={22} /></GuardianIconButton><span className="messages-avatar">{conversation.avatarLabel}</span><div><h1>{conversation.displayName}</h1><p>{copy.participantStatus} · {copy.statusOffline}</p></div><GuardianIconButton onClick={() => setMore((value) => !value)} aria-label={copy.more}><DotsThree size={21} weight="bold" /></GuardianIconButton>{more && <div className="chat-more-menu"><GuardianButton variant="danger" icon={<Trash size={18} />} onClick={() => { setMore(false); setDeleteConversation(true) }}>{copy.deleteConversation}</GuardianButton><GuardianButton disabled>{copy.recallUnavailable}</GuardianButton></div>}</header>
    <p className="messages-connection-state">{connectionLabel}</p>
    <main className="message-thread" aria-live="polite">
      {messages.length === 0 && <div className="messages-empty"><p>{copy.noMessages}</p></div>}
      {groups.map(({ day, message }, index) => <div key={message.id}>{index === 0 || groups[index - 1].day !== day ? <div className="day-separator"><span>{dateLabel(message.createdAt)}</span></div> : null}<MessageBubble message={message} repository={repository} locale={locale} copy={copy} onDelete={() => setDeleteMessageId(message.id)} /></div>)}
      {messages.some((message) => message.status === 'failed') && <GuardianButton className="messages-retry" onClick={() => void onRetry()}>{copy.retry}</GuardianButton>}
    </main>
    <MessageComposer copy={copy} onSend={onSend} onMedia={onMedia} />
    {deleteConversation && <ConfirmDialog title={copy.deleteConversation} body={copy.deleteConversationConfirm} cancel={copy.cancel} confirm={copy.delete} danger onCancel={() => setDeleteConversation(false)} onConfirm={() => { setDeleteConversation(false); void onDeleteConversation() }} />}
    {deleteMessageId && <ConfirmDialog title={copy.deleteForMe} body={copy.deleteMessageConfirm} cancel={copy.cancel} confirm={copy.delete} danger onCancel={() => setDeleteMessageId('')} onConfirm={() => { const id = deleteMessageId; setDeleteMessageId(''); void onDeleteMessage(id) }} />}
  </section>
}
