import { describe, expect, test } from 'vitest'
import type { Conversation, Message, MessagesBackup, StoredMediaAsset } from '../models/messages'
import { MessagesRepository } from '../repository/MessagesRepository'
import type { MessageStorage } from '../storage/MessageStorage'
import type { RealtimeTransport } from '../transport/RealtimeTransport'
import { UnavailableRealtimeTransport } from '../transport/RealtimeTransport'

class TestStorage implements MessageStorage {
  conversations = new Map<string, Conversation>(); messages = new Map<string, Message>(); media = new Map<string, StoredMediaAsset>()
  async listConversations() { return [...this.conversations.values()] }
  async getConversation(id: string) { return this.conversations.get(id) }
  async listMessages(conversationId: string) { return [...this.messages.values()].filter((item) => item.conversationId === conversationId) }
  async getMessage(id: string) { return this.messages.get(id) }
  async getMediaAsset(id: string) { return this.media.get(id) }
  async saveConversation(value: Conversation) { this.conversations.set(value.id, value) }
  async saveMessage(message: Message, conversation: Conversation) { this.messages.set(message.id, message); this.conversations.set(conversation.id, conversation) }
  async saveMediaMessage(asset: StoredMediaAsset, message: Message, conversation: Conversation) { this.media.set(asset.reference.id, asset); await this.saveMessage(message, conversation) }
  async migrateLocalIdentity(fromUserId: string, toUserId: string) {
    this.conversations = new Map([...this.conversations.values()].map((item) => [item.id, { ...item, participantIds: item.participantIds.map((id) => id === fromUserId ? toUserId : id) }]))
    this.messages = new Map([...this.messages.values()].map((item) => [item.id, item.senderId === fromUserId ? { ...item, senderId: toUserId } : item]))
  }
  async exportBackup(): Promise<MessagesBackup> { return { format: 'guardian-messages-backup', version: 1, exportedAt: new Date(0).toISOString(), conversations: await this.listConversations(), messages: [...this.messages.values()], media: [...this.media.values()] } }
  async restoreBackup(backup: MessagesBackup) { this.conversations = new Map(backup.conversations.map((item) => [item.id, item])); this.messages = new Map(backup.messages.map((item) => [item.id, item])); this.media = new Map(backup.media.map((item) => [item.reference.id, item])) }
}

function harness() {
  let now = 1_000; let sequence = 0; const storage = new TestStorage()
  const repository = new MessagesRepository(storage, new UnavailableRealtimeTransport(), 'owner', () => ++now, () => `id-${++sequence}`)
  return { storage, repository, tick: () => ++now }
}

describe('MessagesRepository', () => {
  test('creates a conversation and preserves a pending text message across repository reload', async () => {
    const { storage, repository } = harness(); const conversation = await repository.createConversation('Dr. Lee'); const message = await repository.sendText(conversation.id, 'Hello')
    expect(message.status).toBe('pending')
    const reloaded = new MessagesRepository(storage, new UnavailableRealtimeTransport(), 'owner', () => 2_000, () => 'unused')
    expect((await reloaded.listConversations())[0].displayName).toBe('Dr. Lee')
    expect((await reloaded.listMessages(conversation.id))[0].text).toBe('Hello')
  })

  test('soft deletes only the current user message and then soft deletes its conversation', async () => {
    const { storage, repository } = harness(); const conversation = await repository.createConversation('Mia'); const message = await repository.sendText(conversation.id, 'Private')
    await repository.deleteMessageForMe(message.id)
    expect(await repository.listMessages(conversation.id)).toEqual([])
    expect((await storage.getMessage(message.id))?.deletedAt).toBeTypeOf('number')
    await repository.deleteConversation(conversation.id)
    expect(await repository.listConversations()).toEqual([])
    expect((await storage.getConversation(conversation.id))?.deletedAt).toBeTypeOf('number')
  })

  test('increments unread for incoming messages and marks them read when opened', async () => {
    const { repository, tick } = harness(); const conversation = await repository.createConversation('Alex')
    await repository.ingestIncoming({ id: 'incoming', conversationId: conversation.id, senderId: 'contact', type: 'text', text: 'Ping', createdAt: tick(), status: 'delivered', deliveredAt: tick() })
    expect((await repository.getConversation(conversation.id))?.unreadCount).toBe(1)
    await repository.markConversationRead(conversation.id)
    expect((await repository.getConversation(conversation.id))?.unreadCount).toBe(0)
    expect((await repository.listMessages(conversation.id))[0]).toMatchObject({ status: 'read', readAt: expect.any(Number) })
  })

  test('persists remote delivery and read acknowledgements for incoming messages', async () => {
    const storage = new TestStorage()
    const acknowledgements: Array<{ conversationId: string; messageIds: string[]; state: string }> = []
    const conversation: Conversation = { id: 'conversation', participantIds: ['owner', 'contact'], displayName: 'Contact', avatarLabel: 'C', createdAt: 1, updatedAt: 1, unreadCount: 0, muted: false, pinned: false }
    await storage.saveConversation(conversation)
    const remoteMessage: Message = { id: 'incoming', conversationId: conversation.id, senderId: 'contact', type: 'text', text: 'Ping', createdAt: 2, status: 'delivered' }
    const transport: RealtimeTransport = {
      capability: 'available',
      async send() { return { status: 'sent', at: 1 } },
      async fetchMessages() { return [remoteMessage] },
      async acknowledge(conversationId, messageIds, state) { acknowledgements.push({ conversationId, messageIds, state }) },
      subscribe() { return Object.assign(() => undefined, { ready: Promise.resolve() }) },
    }
    const repository = new MessagesRepository(storage, transport, 'owner', () => 3)
    await repository.synchronizeConversation(conversation.id)
    await repository.markConversationRead(conversation.id)
    expect(acknowledgements).toEqual([
      { conversationId: conversation.id, messageIds: ['incoming'], state: 'delivered' },
      { conversationId: conversation.id, messageIds: ['incoming'], state: 'read' },
    ])
  })

  test('stores image and video blobs separately from message records', async () => {
    const { storage, repository } = harness(); const conversation = await repository.createConversation('Media')
    const image = await repository.sendMedia(conversation.id, 'image', new File(['image'], 'pet.jpg', { type: 'image/jpeg' }))
    const video = await repository.sendMedia(conversation.id, 'video', new File(['video'], 'walk.mp4', { type: 'video/mp4' }))
    expect(image).not.toHaveProperty('blob'); expect(video).not.toHaveProperty('blob')
    expect((await storage.getMediaAsset(image.mediaRefId!))?.reference).toMatchObject({ fileName: 'pet.jpg', transferStatus: 'local' })
    expect((await storage.getMediaAsset(video.mediaRefId!))?.blob).toBeInstanceOf(Blob)
  })

  test('exports and restores conversations, messages, tombstones and media', async () => {
    const { repository } = harness(); const conversation = await repository.createConversation('Backup'); await repository.sendText(conversation.id, 'Durable'); await repository.sendMedia(conversation.id, 'file', new File(['data'], 'care.pdf', { type: 'application/pdf' }))
    const backup = await repository.exportBackup(); const restoredStorage = new TestStorage(); const restored = new MessagesRepository(restoredStorage, new UnavailableRealtimeTransport(), 'owner')
    await restored.restoreBackup(backup)
    expect(await restored.listConversations()).toHaveLength(1); expect(await restored.listMessages(conversation.id)).toHaveLength(2); expect((await restored.exportBackup()).media).toHaveLength(1)
  })

  test('does not permit local delete of another participant message', async () => {
    const { repository, tick } = harness(); const conversation = await repository.createConversation('Owner check')
    await repository.ingestIncoming({ id: 'foreign', conversationId: conversation.id, senderId: 'contact', type: 'text', text: 'Owned by contact', createdAt: tick(), status: 'delivered' })
    await expect(repository.deleteMessageForMe('foreign')).rejects.toThrow('message-delete-not-owner')
  })

  test('keeps failed and pending messages durable when retry transport remains unavailable', async () => {
    const { storage, repository } = harness(); const conversation = await repository.createConversation('Offline')
    const pending = await repository.sendText(conversation.id, 'Pending')
    const failed: Message = { ...pending, id: 'failed', text: 'Failed', status: 'failed' }
    await storage.saveMessage(failed, conversation)
    await repository.retryPending(conversation.id)
    expect((await storage.getMessage(pending.id))?.status).toBe('pending')
    expect((await storage.getMessage(failed.id))?.status).toBe('failed')
  })

  test('migrates the legacy local owner only inside local persistence', async () => {
    const storage = new TestStorage()
    const conversation: Conversation = { id: 'conversation', participantIds: ['guardian-local-owner'], displayName: 'Legacy', avatarLabel: 'L', createdAt: 1, updatedAt: 1, unreadCount: 0, muted: false, pinned: false }
    const legacy: Message = { id: 'legacy', conversationId: conversation.id, senderId: 'guardian-local-owner', type: 'text', text: 'Local', createdAt: 1, status: 'pending' }
    await storage.saveMessage(legacy, conversation)
    const repository = new MessagesRepository(storage, new UnavailableRealtimeTransport(), 'authenticated-user')
    await repository.initializeIdentity()
    expect((await storage.getConversation(conversation.id))?.participantIds).toEqual(['authenticated-user'])
    expect((await storage.getMessage(legacy.id))?.senderId).toBe('authenticated-user')
  })

  test('deduplicates a remote replay by stable message identity', async () => {
    const { storage, repository } = harness()
    const conversation = await repository.createConversation('Replay')
    const local = await repository.sendText(conversation.id, 'Once')
    await repository.ingestIncoming({ ...local, status: 'sent', sentAt: 2_000, serverCreatedAt: 2_000 })
    await repository.ingestIncoming({ ...local, status: 'sent', sentAt: 2_000, serverCreatedAt: 2_000 })
    expect(await storage.listMessages(conversation.id)).toHaveLength(1)
  })

  test('exposes explicit invite acceptance without public identity lookup', async () => {
    const storage = new TestStorage()
    const respondToInvite = async (_inviteId: string, _accept: boolean) => 'conversation-accepted'
    const transport: RealtimeTransport = {
      capability: 'available',
      async send() { return { status: 'sent', at: 1 } },
      async listPendingInvites() { return [{ id: 'invite-1', conversationId: 'conversation-accepted', invitedBy: 'contact', expiresAt: 2_000 }] },
      respondToInvite,
      async listConversations() { return [] },
      async fetchMessages() { return [] },
      subscribe() { return Object.assign(() => undefined, { ready: Promise.resolve() }) },
    }
    const repository = new MessagesRepository(storage, transport, 'owner')
    expect(await repository.listPendingInvites()).toHaveLength(1)
    await expect(repository.respondToInvite('invite-1', true)).resolves.toBe('conversation-accepted')
  })
})
