import { CaretLeft, MagnifyingGlass, Plus } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { GuardianButton, GuardianIconButton } from '../../../components/GuardianButton'
import type { AppLocale } from '../../../i18n/translations'
import type { Conversation, Message } from '../models/messages'
import { ConversationRow } from '../components/ConversationRow'

export function ConversationListView({ conversations, locale, copy, messagesByConversation, loading, error, onBack, onOpen, onCreate, onRetry }: { conversations: Conversation[]; locale: AppLocale; copy: Record<string, string>; messagesByConversation: Map<string, Message | undefined>; loading: boolean; error: string; onBack: () => void; onOpen: (conversation: Conversation) => void; onCreate: (name: string) => Promise<void>; onRetry: () => void }) {
  const [query, setQuery] = useState(''); const [creating, setCreating] = useState(false); const [name, setName] = useState('')
  const filtered = useMemo(() => conversations.filter((item) => item.displayName.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))), [conversations, locale, query])
  async function create() { if (!name.trim()) return; const value = name; setName(''); setCreating(false); await onCreate(value) }
  return <section className="messages-page conversation-list-page" data-testid="messages-conversation-list">
    <header className="messages-topbar"><GuardianIconButton onClick={onBack} aria-label={copy.back}><CaretLeft size={22} /></GuardianIconButton><div><span>GUARDIAN OS</span><h1>{copy.title}</h1></div><GuardianIconButton onClick={() => setCreating(true)} aria-label={copy.newConversation}><Plus size={21} /></GuardianIconButton></header>
    <p className="messages-connection-state" role="status">{copy.offline}</p>
    <label className="conversation-search"><MagnifyingGlass size={18} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.search} /></label>
    <div className="conversation-list">
      {loading && <div className="messages-empty" aria-busy="true">{copy.title}…</div>}
      {!loading && error && <div className="messages-empty" role="alert"><p>{error}</p><GuardianButton onClick={onRetry}>{copy.retry}</GuardianButton></div>}
      {!loading && !error && conversations.length === 0 && <div className="messages-empty"><div className="messages-empty-mark"><Plus size={26} /></div><h2>{copy.emptyTitle}</h2><p>{copy.emptyBody}</p><GuardianButton variant="primary" onClick={() => setCreating(true)}>{copy.newConversation}</GuardianButton></div>}
      {!loading && !error && conversations.length > 0 && filtered.length === 0 && <div className="messages-empty"><p>{copy.noResults}</p></div>}
      {filtered.map((conversation) => <ConversationRow key={conversation.id} conversation={conversation} lastMessage={messagesByConversation.get(conversation.id)} locale={locale} unreadLabel={copy.unread} onOpen={() => onOpen(conversation)} />)}
    </div>
    <small className="messages-local-note">{copy.localPrivacy}</small>
    {creating && <div className="messages-dialog-backdrop" role="presentation"><form className="messages-dialog" onSubmit={(event) => { event.preventDefault(); void create() }}><h2>{copy.newConversation}</h2><label>{copy.contactName}<input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={80} /></label><div><GuardianButton onClick={() => setCreating(false)}>{copy.cancel}</GuardianButton><GuardianButton variant="primary" type="submit" disabled={!name.trim()}>{copy.create}</GuardianButton></div></form></div>}
  </section>
}
