import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getLocale } from '../../../i18n/translations'
import type { Conversation, ConversationInvite, Message } from '../models/messages'
import { MessagesRepository } from '../repository/MessagesRepository'
import { IndexedDbMessageStorage } from '../storage/IndexedDbMessageStorage'
import { UnavailableRealtimeTransport } from '../transport/RealtimeTransport'
import { SupabaseRealtimeTransport } from '../transport/SupabaseRealtimeTransport'
import { MessageSyncService } from '../sync/MessageSyncService'
import { isGuardianSupabaseConfigured } from '../../../platform/supabase/client'
import { messagesCopy, messagesInviteCopy } from '../messages-copy'

export function useMessages(currentUserId?: string, enableRemote = true) {
  const copy = messagesCopy(getLocale())
  const inviteCopy = messagesInviteCopy(getLocale())
  const repository = useMemo(() => new MessagesRepository(
    new IndexedDbMessageStorage(),
    currentUserId && enableRemote && isGuardianSupabaseConfigured() ? new SupabaseRealtimeTransport(currentUserId) : new UnavailableRealtimeTransport(),
    currentUserId || 'guardian-local-owner',
  ), [currentUserId, enableRemote])
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversation, setActiveConversation] = useState<Conversation>()
  const [messages, setMessages] = useState<Message[]>([])
  const [pendingInvites, setPendingInvites] = useState<ConversationInvite[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const activeConversationId = useRef<string | undefined>(undefined)
  activeConversationId.current = activeConversation?.id
  const conversationKey = conversations.map((conversation) => conversation.id).sort().join(',')

  const refreshConversations = useCallback(async () => {
    try {
      const [nextConversations, nextInvites] = await Promise.all([repository.listConversations(), repository.listPendingInvites()])
      setConversations(nextConversations); setPendingInvites(nextInvites); setError('')
    }
    catch { setError(copy.storageError) }
    finally { setLoading(false) }
  }, [copy.storageError, repository])

  useEffect(() => {
    let stop: () => void = () => undefined
    void repository.initializeIdentity().then(async () => {
      await refreshConversations()
      if (repository.isRealtimeAvailable()) {
        const sync = new MessageSyncService(repository)
        stop = sync.start(async (changedConversationId) => {
          if (changedConversationId && activeConversationId.current === changedConversationId) {
            await repository.markConversationRead(changedConversationId)
            setMessages(await repository.listMessages(changedConversationId))
            setActiveConversation(await repository.getConversation(changedConversationId))
          }
          await refreshConversations()
        })
      }
    })
    return () => stop()
  }, [conversationKey, refreshConversations, repository])

  const refreshMessages = useCallback(async (conversationId: string) => {
    setMessages(await repository.listMessages(conversationId))
    const current = await repository.getConversation(conversationId)
    setActiveConversation(current)
    await refreshConversations()
  }, [refreshConversations, repository])

  const openConversation = useCallback(async (conversation: Conversation) => {
    setActiveConversation(conversation)
    await repository.markConversationRead(conversation.id)
    await refreshMessages(conversation.id)
  }, [refreshMessages, repository])

  const closeConversation = useCallback(() => { setActiveConversation(undefined); setMessages([]); void refreshConversations() }, [refreshConversations])

  return useMemo(() => ({
    repository, copy, inviteCopy, conversations, pendingInvites, activeConversation, messages, loading, error,
    refreshConversations, refreshMessages, openConversation, closeConversation,
    createConversation: async (name: string, email: string) => { const conversation = await repository.createConversation(name, email); await refreshConversations(); await openConversation(conversation) },
    respondToInvite: async (inviteId: string, accept: boolean) => { await repository.respondToInvite(inviteId, accept); await refreshConversations() },
    sendText: async (text: string) => { if (!activeConversation) return; await repository.sendText(activeConversation.id, text); await refreshMessages(activeConversation.id) },
    sendMedia: async (type: 'image' | 'video' | 'file', file: File) => { if (!activeConversation) return; await repository.sendMedia(activeConversation.id, type, file); await refreshMessages(activeConversation.id) },
    deleteMessage: async (id: string) => { if (!activeConversation) return; await repository.deleteMessageForMe(id); await refreshMessages(activeConversation.id) },
    deleteConversation: async () => { if (!activeConversation) return; await repository.deleteConversation(activeConversation.id); closeConversation() },
    retry: async () => { if (!activeConversation) return; await repository.retryPending(activeConversation.id); await refreshMessages(activeConversation.id) },
    realtimeAvailable: repository.isRealtimeAvailable(),
  }), [activeConversation, closeConversation, conversations, copy, error, inviteCopy, loading, messages, openConversation, pendingInvites, refreshConversations, refreshMessages, repository])
}
