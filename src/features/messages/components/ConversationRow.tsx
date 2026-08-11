import { BellSlash, PushPin } from '@phosphor-icons/react'
import type { AppLocale } from '../../../i18n/translations'
import type { Conversation, Message } from '../models/messages'

export function ConversationRow({ conversation, lastMessage, locale, unreadLabel, onOpen }: { conversation: Conversation; lastMessage?: Message; locale: AppLocale; unreadLabel: string; onOpen: () => void }) {
  const preview = lastMessage?.type === 'text' ? lastMessage.text : lastMessage ? `[${lastMessage.type}]` : '—'
  return <button className="conversation-row" type="button" onClick={onOpen} data-testid={`conversation-${conversation.id}`}>
    <span className="messages-avatar" aria-hidden="true">{conversation.avatarLabel}</span>
    <span className="conversation-copy"><span className="conversation-name">{conversation.displayName}{conversation.pinned && <PushPin size={13} weight="fill" />}{conversation.muted && <BellSlash size={13} />}</span><span className="conversation-preview">{preview}</span></span>
    <span className="conversation-meta"><time>{new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(conversation.updatedAt)}</time>{conversation.unreadCount > 0 && <b aria-label={`${conversation.unreadCount} ${unreadLabel}`}>{conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}</b>}</span>
  </button>
}
