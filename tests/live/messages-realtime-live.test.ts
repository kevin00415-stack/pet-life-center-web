import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, describe, expect, test } from 'vitest'
import { decodeBackupPayload } from '../../src/device-store'
import type { Conversation, Message, MessagesBackup, StoredMediaAsset } from '../../src/features/messages/models/messages'
import { MessagesRepository } from '../../src/features/messages/repository/MessagesRepository'
import type { MessageStorage } from '../../src/features/messages/storage/MessageStorage'
import { SupabaseRealtimeTransport } from '../../src/features/messages/transport/SupabaseRealtimeTransport'
import { UnavailableRealtimeTransport } from '../../src/features/messages/transport/RealtimeTransport'

const live = process.env.GUARDIAN_LIVE_REALTIME_TEST === '1'
const required = (name: string) => {
  const value = process.env[name]
  if (!value) throw new Error(`missing-${name.toLowerCase()}`)
  return value
}

class MemoryMessageStorage implements MessageStorage {
  conversations = new Map<string, Conversation>()
  messages = new Map<string, Message>()
  media = new Map<string, StoredMediaAsset>()
  async listConversations() { return [...this.conversations.values()] }
  async getConversation(id: string) { return this.conversations.get(id) }
  async listMessages(conversationId: string) { return [...this.messages.values()].filter((message) => message.conversationId === conversationId) }
  async getMessage(id: string) { return this.messages.get(id) }
  async getMediaAsset(id: string) { return this.media.get(id) }
  async saveConversation(conversation: Conversation) { this.conversations.set(conversation.id, conversation) }
  async saveMessage(message: Message, conversation: Conversation) { this.messages.set(message.id, message); this.conversations.set(conversation.id, conversation) }
  async saveMediaMessage(asset: StoredMediaAsset, message: Message, conversation: Conversation) { this.media.set(asset.reference.id, asset); await this.saveMessage(message, conversation) }
  async migrateLocalIdentity(fromUserId: string, toUserId: string) {
    this.conversations = new Map([...this.conversations.values()].map((conversation) => [conversation.id, { ...conversation, participantIds: conversation.participantIds.map((id) => id === fromUserId ? toUserId : id) }]))
    this.messages = new Map([...this.messages.values()].map((message) => [message.id, message.senderId === fromUserId ? { ...message, senderId: toUserId } : message]))
  }
  async exportBackup(): Promise<MessagesBackup> { return { format: 'guardian-messages-backup', version: 1, exportedAt: new Date().toISOString(), conversations: await this.listConversations(), messages: [...this.messages.values()], media: [...this.media.values()] } }
  async restoreBackup(backup: MessagesBackup) { this.conversations = new Map(backup.conversations.map((item) => [item.id, item])); this.messages = new Map(backup.messages.map((item) => [item.id, item])); this.media = new Map(backup.media.map((item) => [item.reference.id, item])) }
}

function withTimeout<T>(promise: Promise<T>, label: string, milliseconds = 20_000) {
  return Promise.race<T>([
    promise,
    new Promise<T>((_resolve, reject) => setTimeout(() => reject(new Error(`${label}-timeout`)), milliseconds)),
  ])
}

describe.skipIf(!live)('Guardian Messages live realtime', () => {
  const clients: SupabaseClient[] = []
  const cleanup: Array<() => Promise<unknown>> = []

  afterAll(async () => {
    for (const action of cleanup.reverse()) await action().catch(() => undefined)
    await Promise.all(clients.map((client) => client.auth.signOut().catch(() => undefined)))
    await Promise.all(clients.map((client) => client.removeAllChannels()))
  })

  test('A and B exchange, reconcile, deduplicate and enforce private access', async () => {
    const url = required('GUARDIAN_SUPABASE_URL')
    const key = required('GUARDIAN_SUPABASE_PUBLISHABLE_KEY')
    const identities = ['A', 'B', 'C'].map((label) => ({
      label,
      id: required(`GUARDIAN_TEST_${label}_ID`),
      email: required(`GUARDIAN_TEST_${label}_EMAIL`),
      password: required(`GUARDIAN_TEST_${label}_PASSWORD`),
    }))
    const [identityA, identityB, identityC] = identities
    const makeClient = () => {
      const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
      clients.push(client)
      return client
    }
    const [clientA, clientB, clientC] = [makeClient(), makeClient(), makeClient()]
    for (const [client, identity] of [[clientA, identityA], [clientB, identityB], [clientC, identityC]] as const) {
      const result = await client.auth.signInWithPassword({ email: identity.email, password: identity.password })
      expect(result.error).toBeNull()
      expect(result.data.user?.id).toBe(identity.id)
    }

    const transportA = new SupabaseRealtimeTransport(identityA.id, Promise.resolve(clientA))
    const transportB = new SupabaseRealtimeTransport(identityB.id, Promise.resolve(clientB))
    const conversation = await transportA.createConversation(identityB.email, 'Guardian live gate')
    const invite = (await transportB.listPendingInvites()).find((item) => item.conversationId === conversation.id)
    expect(invite).toBeDefined()
    await expect(transportB.respondToInvite(invite!.id, true)).resolves.toBe(conversation.id)

    const received: Message[] = []
    let resolveMessage: (message: Message) => void = () => undefined
    const firstMessage = new Promise<Message>((resolve) => { resolveMessage = resolve })
    let resolveOfflineMessage: (message: Message) => void = () => undefined
    const offlineMessageReceived = new Promise<Message>((resolve) => { resolveOfflineMessage = resolve })
    const subscription = transportB.subscribe(conversation.id, (message) => {
      if (received.some((item) => item.id === message.id)) return
      received.push(message)
      resolveMessage(message)
      if (message.text === 'Offline once') resolveOfflineMessage(message)
    })
    cleanup.push(async () => subscription())
    await withTimeout(subscription.ready, 'private-broadcast-subscribe')

    const onlineMessage: Message = {
      id: crypto.randomUUID(), clientMessageId: crypto.randomUUID(), conversationId: conversation.id,
      senderId: identityA.id, type: 'text', text: 'A to B live', createdAt: Date.now(), status: 'pending',
    }
    await transportA.send(onlineMessage)
    await expect(withTimeout(firstMessage, 'a-to-b-live')).resolves.toMatchObject({ id: onlineMessage.id, text: 'A to B live' })
    expect(received.filter((message) => message.id === onlineMessage.id)).toHaveLength(1)

    const storageB = new MemoryMessageStorage()
    await storageB.saveConversation({ ...conversation, participantIds: [identityA.id, identityB.id] })
    const repositoryB = new MessagesRepository(storageB, transportB, identityB.id)
    await repositoryB.synchronizeConversation(conversation.id)
    expect((await transportA.fetchMessages(conversation.id)).find((message) => message.id === onlineMessage.id)?.status).toBe('delivered')
    await repositoryB.markConversationRead(conversation.id)
    expect((await transportA.fetchMessages(conversation.id)).find((message) => message.id === onlineMessage.id)?.status).toBe('read')

    const storageA = new MemoryMessageStorage()
    await storageA.saveConversation({ ...conversation, participantIds: [identityA.id, identityB.id] })
    const offlineRepository = new MessagesRepository(storageA, new UnavailableRealtimeTransport(), identityA.id)
    const pending = await offlineRepository.sendText(conversation.id, 'Offline once')
    expect(pending.status).toBe('pending')
    const reconnectedRepository = new MessagesRepository(storageA, transportA, identityA.id)
    await reconnectedRepository.retryPending(conversation.id)
    await expect(withTimeout(offlineMessageReceived, 'offline-reconnect-broadcast')).resolves.toMatchObject({ id: pending.id })
    expect(received.filter((message) => message.id === pending.id)).toHaveLength(1)
    const messagesBackup = await reconnectedRepository.exportBackup()
    const backupV7 = JSON.stringify({
      format: 'maohai-care-backup', version: 7, exportedAt: new Date().toISOString(),
      pets: [], reminders: [], voices: [], memories: [], growth: [], media: [], abnormalEvents: {},
      messages: messagesBackup,
    })
    const restoredV7 = decodeBackupPayload(backupV7)
    expect(restoredV7.version).toBe(7)
    const restoredStorage = new MemoryMessageStorage()
    const restoredRepository = new MessagesRepository(restoredStorage, transportA, identityA.id)
    await restoredRepository.restoreBackup(restoredV7.messages!)
    await restoredRepository.retryPending(conversation.id)
    await new Promise((resolve) => setTimeout(resolve, 750))
    expect(received.filter((message) => message.id === pending.id)).toHaveLength(1)
    const remoteAfterRestore = await transportB.fetchMessages(conversation.id)
    expect(remoteAfterRestore.filter((message) => message.id === pending.id)).toHaveLength(1)

    const reloadA = makeClient(); const reloadB = makeClient()
    await reloadA.auth.signInWithPassword({ email: identityA.email, password: identityA.password })
    await reloadB.auth.signInWithPassword({ email: identityB.email, password: identityB.password })
    expect((await new SupabaseRealtimeTransport(identityA.id, Promise.resolve(reloadA)).fetchMessages(conversation.id)).map((message) => message.id)).toContain(onlineMessage.id)
    expect((await new SupabaseRealtimeTransport(identityB.id, Promise.resolve(reloadB)).fetchMessages(conversation.id)).map((message) => message.id)).toContain(pending.id)

    const hiddenConversation = await clientC.from('conversations').select('id').eq('id', conversation.id)
    const hiddenMessages = await clientC.from('messages').select('id').eq('conversation_id', conversation.id)
    expect(hiddenConversation.error).toBeNull(); expect(hiddenConversation.data).toEqual([])
    expect(hiddenMessages.error).toBeNull(); expect(hiddenMessages.data).toEqual([])
    const forged = await clientA.from('messages').insert({
      id: crypto.randomUUID(), conversation_id: conversation.id, sender_id: identityB.id,
      client_message_id: crypto.randomUUID(), message_type: 'text', original_text: 'forged', client_created_at: new Date().toISOString(),
    })
    expect(forged.error).not.toBeNull()

    const objectPath = `${conversation.id}/${onlineMessage.id}/${crypto.randomUUID()}.txt`
    const uploaded = await clientA.storage.from('guardian-message-attachments').upload(objectPath, new Blob(['private attachment'], { type: 'text/plain' }))
    expect(uploaded.error).toBeNull()
    cleanup.push(async () => clientA.storage.from('guardian-message-attachments').remove([objectPath]))
    const memberDownload = await clientB.storage.from('guardian-message-attachments').download(objectPath)
    const unrelatedDownload = await clientC.storage.from('guardian-message-attachments').download(objectPath)
    expect(memberDownload.error).toBeNull()
    expect(await memberDownload.data?.text()).toBe('private attachment')
    expect(unrelatedDownload.error).not.toBeNull()
  }, 60_000)
})
