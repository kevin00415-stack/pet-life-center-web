import { CaretLeft, MagnifyingGlass, Plus } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { GuardianButton, GuardianIconButton } from '../../../components/GuardianButton'
import type { AppLocale } from '../../../i18n/translations'
import type { Conversation, ConversationInvite, Message } from '../models/messages'
import { ConversationRow } from '../components/ConversationRow'

export function ConversationListView({ conversations, pendingInvites, locale, copy, inviteCopy, messagesByConversation, loading, error, connectionLabel, onBack, onOpen, onCreate, onRespondToInvite, onRetry, onSignOut }: { conversations: Conversation[]; pendingInvites: ConversationInvite[]; locale: AppLocale; copy: Record<string, string>; inviteCopy: Record<string, string>; messagesByConversation: Map<string, Message | undefined>; loading: boolean; error: string; connectionLabel: string; onBack: () => void; onOpen: (conversation: Conversation) => void; onCreate: (name: string, email: string) => Promise<void>; onRespondToInvite: (inviteId: string, accept: boolean) => Promise<void>; onRetry: () => void; onSignOut: () => void }) {
  const [query, setQuery] = useState(''); const [creating, setCreating] = useState(false); const [name, setName] = useState(''); const [email, setEmail] = useState('')
  const filtered = useMemo(() => conversations.filter((item) => item.displayName.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))), [conversations, locale, query])
  async function create() { if (!name.trim() || !email.includes('@')) return; const value = name; const target = email; setName(''); setEmail(''); setCreating(false); await onCreate(value, target) }
  return <section className="messages-page conversation-list-page" data-testid="messages-conversation-list">
    <header className="messages-topbar"><GuardianIconButton onClick={onBack} aria-label={copy.back}><CaretLeft size={22} /></GuardianIconButton><div><span>{copy.platformBrand}</span><h1>{copy.title}</h1></div><GuardianIconButton onClick={() => setCreating(true)} aria-label={copy.newConversation}><Plus size={21} /></GuardianIconButton></header>
    <p className="messages-connection-state" role="status">{connectionLabel}</p>
    <label className="conversation-search"><MagnifyingGlass size={18} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.search} /></label>
    {pendingInvites.length > 0 && <section className="messages-invites" aria-label={inviteCopy.title}>
      {pendingInvites.map((invite) => <article className="messages-invite-card" key={invite.id}><div><strong>{inviteCopy.title}</strong><p>{inviteCopy.body}</p></div><div className="messages-invite-actions"><GuardianButton variant="compact" onClick={() => void onRespondToInvite(invite.id, false)}>{inviteCopy.decline}</GuardianButton><GuardianButton variant="primary" onClick={() => void onRespondToInvite(invite.id, true)}>{inviteCopy.accept}</GuardianButton></div></article>)}
    </section>}
    <div className="conversation-list">
      {loading && <div className="messages-empty" aria-busy="true">{copy.title}…</div>}
      {!loading && error && <div className="messages-empty" role="alert"><p>{error}</p><GuardianButton onClick={onRetry}>{copy.retry}</GuardianButton></div>}
      {!loading && !error && conversations.length === 0 && <div className="messages-empty"><div className="messages-empty-mark"><Plus size={26} /></div><h2>{copy.emptyTitle}</h2><p>{copy.emptyBody}</p><GuardianButton variant="primary" onClick={() => setCreating(true)}>{copy.newConversation}</GuardianButton></div>}
      {!loading && !error && conversations.length > 0 && filtered.length === 0 && <div className="messages-empty"><p>{copy.noResults}</p></div>}
      {filtered.map((conversation) => <ConversationRow key={conversation.id} conversation={conversation} lastMessage={messagesByConversation.get(conversation.id)} locale={locale} unreadLabel={copy.unread} onOpen={() => onOpen(conversation)} />)}
    </div>
    <div className="messages-local-note"><small>{copy.localPrivacy}</small><GuardianButton variant="compact" onClick={onSignOut}>Sign out</GuardianButton></div>
    {creating && <div className="messages-dialog-backdrop" role="presentation"><form className="messages-dialog" onSubmit={(event) => { event.preventDefault(); void create() }}><h2>{copy.newConversation}</h2><label>{copy.contactName}<input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={80} /></label><label>Email invite<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><p className="messages-invite-note">Private invite only. There is no public user search.</p><div><GuardianButton onClick={() => setCreating(false)}>{copy.cancel}</GuardianButton><GuardianButton variant="primary" type="submit" disabled={!name.trim() || !email.includes('@')}>{copy.create}</GuardianButton></div></form></div>}
  </section>
}
