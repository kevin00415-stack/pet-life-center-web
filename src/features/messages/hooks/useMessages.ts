import { useCallback, useEffect, useMemo, useState } from 'react'
import { getLocale } from '../../../i18n/translations'
import type { Conversation, Message } from '../models/messages'
import { MessagesRepository } from '../repository/MessagesRepository'
import { IndexedDbMessageStorage } from '../storage/IndexedDbMessageStorage'
import { UnavailableRealtimeTransport } from '../transport/RealtimeTransport'
import { messagesCopy } from '../messages-copy'

const repository = new MessagesRepository(new IndexedDbMessageStorage(), new UnavailableRealtimeTransport(), 'guardian-local-owner')

export function useMessages() {
  const copy = messagesCopy(getLocale())
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversation, setActiveConversation] = useState<Conversation>()
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refreshConversations = useCallback(async () => {
    try { setConversations(await repository.listConversations()); setError('') }
    catch { setError(copy.storageError) }
    finally { setLoading(false) }
  }, [copy.storageError])

  useEffect(() => { void refreshConversations() }, [refreshConversations])

  const refreshMessages = useCallback(async (conversationId: string) => {
    setMessages(await repository.listMessages(conversationId))
    const current = await repository.getConversation(conversationId)
    setActiveConversation(current)
    await refreshConversations()
  }, [refreshConversations])

  const openConversation = useCallback(async (conversation: Conversation) => {
    setActiveConversation(conversation)
    await repository.markConversationRead(conversation.id)
    await refreshMessages(conversation.id)
  }, [refreshMessages])

  const closeConversation = useCallback(() => { setActiveConversation(undefined); setMessages([]); void refreshConversations() }, [refreshConversations])

  return useMemo(() => ({
    repository, copy, conversations, activeConversation, messages, loading, error,
    refreshConversations, refreshMessages, openConversation, closeConversation,
    createConversation: async (name: string) => { const conversation = await repository.createConversation(name); await refreshConversations(); await openConversation(conversation) },
    sendText: async (text: string) => { if (!activeConversation) return; await repository.sendText(activeConversation.id, text); await refreshMessages(activeConversation.id) },
    sendMedia: async (type: 'image' | 'video' | 'file', file: File) => { if (!activeConversation) return; await repository.sendMedia(activeConversation.id, type, file); await refreshMessages(activeConversation.id) },
    deleteMessage: async (id: string) => { if (!activeConversation) return; await repository.deleteMessageForMe(id); await refreshMessages(activeConversation.id) },
    deleteConversation: async () => { if (!activeConversation) return; await repository.deleteConversation(activeConversation.id); closeConversation() },
    retry: async () => { if (!activeConversation) return; await repository.retryPending(activeConversation.id); await refreshMessages(activeConversation.id) },
  }), [activeConversation, closeConversation, conversations, copy, error, loading, messages, openConversation, refreshConversations, refreshMessages])
}
