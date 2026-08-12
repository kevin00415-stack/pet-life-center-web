import type { Conversation, Message, MessagesBackup, MessageType, StoredMediaAsset } from '../models/messages'
import type { MessageStorage } from '../storage/MessageStorage'
import type { RealtimeTransport } from '../transport/RealtimeTransport'
import { chooseCanonicalMessage } from '../sync/MessageDeduplicator'

type Clock = () => number
type IdFactory = () => string

export class MessagesRepository {
  private readonly storage: MessageStorage
  private readonly transport: RealtimeTransport
  readonly currentUserId: string
  private readonly now: Clock
  private readonly createId: IdFactory

  constructor(
    storage: MessageStorage,
    transport: RealtimeTransport,
    currentUserId: string,
    now: Clock = Date.now,
    createId: IdFactory = () => crypto.randomUUID(),
  ) {
    this.storage = storage
    this.transport = transport
    this.currentUserId = currentUserId
    this.now = now
    this.createId = createId
  }

  async listConversations() {
    const conversations = (await this.storage.listConversations()).filter((item) => !item.deletedAt)
    return conversations.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
  }

  async getConversation(id: string) {
    const conversation = await this.storage.getConversation(id)
    return conversation?.deletedAt ? undefined : conversation
  }

  async listMessages(conversationId: string) {
    return (await this.storage.listMessages(conversationId)).filter((item) => !item.deletedAt).sort((a, b) => a.createdAt - b.createdAt)
  }

  async createConversation(displayName: string, participantId?: string) {
    const name = displayName.trim()
    if (!name) throw new Error('conversation-name-required')
    if (this.transport.createConversation && participantId) {
      const remote = await this.transport.createConversation(participantId, name)
      await this.storage.saveConversation(remote)
      return remote
    }
    const timestamp = this.now()
    const conversation: Conversation = {
      id: this.createId(),
      participantIds: [this.currentUserId, participantId || `contact:${this.createId()}`],
      displayName: name,
      avatarLabel: name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
      contactStatus: 'offline',
      createdAt: timestamp,
      updatedAt: timestamp,
      unreadCount: 0,
      muted: false,
      pinned: false,
    }
    await this.storage.saveConversation(conversation)
    return conversation
  }

  async sendText(conversationId: string, text: string) {
    const content = text.trim()
    if (!content) throw new Error('message-text-required')
    return this.sendMessage(conversationId, 'text', { text: content })
  }

  async sendMedia(conversationId: string, type: Exclude<MessageType, 'text'>, file: File) {
    if (!file.size) throw new Error('empty-media-file')
    const mediaId = this.createId()
    const asset: StoredMediaAsset = {
      reference: { id: mediaId, conversationId, kind: type, fileName: file.name, mimeType: file.type || 'application/octet-stream', size: file.size, transferStatus: 'local', createdAt: this.now() },
      blob: file,
    }
    return this.sendMessage(conversationId, type, { mediaRefId: mediaId }, asset)
  }

  private async sendMessage(conversationId: string, type: MessageType, content: Pick<Message, 'text' | 'mediaRefId'>, asset?: StoredMediaAsset) {
    const conversation = await this.getConversation(conversationId)
    if (!conversation) throw new Error('conversation-not-found')
    const timestamp = this.now()
    const id = this.createId()
    let message: Message = { id, clientMessageId: id, conversationId, senderId: this.currentUserId, type, ...content, createdAt: timestamp, status: 'pending' }
    const updated = { ...conversation, lastMessageId: message.id, updatedAt: timestamp }
    if (asset) await this.storage.saveMediaMessage(asset, message, updated)
    else await this.storage.saveMessage(message, updated)
    try {
      const receipt = await this.transport.send(message, asset)
      message = { ...message, status: receipt.status, sentAt: receipt.at, deliveredAt: receipt.status === 'delivered' ? receipt.at : undefined }
      await this.storage.saveMessage(message, updated)
    } catch {
      // Durable pending is intentional while the provider-neutral transport is unavailable.
    }
    return message
  }

  async deleteMessageForMe(messageId: string) {
    const message = await this.storage.getMessage(messageId)
    if (!message || message.deletedAt) return
    if (message.senderId !== this.currentUserId) throw new Error('message-delete-not-owner')
    const conversation = await this.storage.getConversation(message.conversationId)
    if (!conversation) throw new Error('conversation-not-found')
    const deleted = { ...message, deletedAt: this.now() }
    const visible = (await this.listMessages(message.conversationId)).filter((item) => item.id !== message.id)
    const last = visible.at(-1)
    await this.storage.saveMessage(deleted, { ...conversation, lastMessageId: last?.id, updatedAt: this.now() })
  }

  async deleteConversation(id: string) {
    const conversation = await this.storage.getConversation(id)
    if (!conversation || conversation.deletedAt) return
    await this.storage.saveConversation({ ...conversation, deletedAt: this.now(), updatedAt: this.now(), unreadCount: 0 })
  }

  async markConversationRead(id: string) {
    const conversation = await this.getConversation(id)
    if (!conversation) return
    const timestamp = this.now()
    const unread = (await this.storage.listMessages(id)).filter((message) => !message.deletedAt && message.senderId !== this.currentUserId && !message.readAt)
    for (const message of unread) await this.storage.saveMessage({ ...message, status: 'read', readAt: timestamp }, conversation)
    await this.storage.saveConversation({ ...conversation, unreadCount: 0 })
    if (this.transport.acknowledge) await this.transport.acknowledge(id, unread.map((message) => message.id), 'read')
  }

  async ingestIncoming(message: Message) {
    const conversation = await this.getConversation(message.conversationId)
    if (!conversation) throw new Error('conversation-not-found')
    const existing = await this.storage.getMessage(message.id)
    const canonical = chooseCanonicalMessage(existing, message)
    const isNewIncoming = !existing && message.senderId !== this.currentUserId
    await this.storage.saveMessage(canonical, { ...conversation, lastMessageId: canonical.id, updatedAt: Math.max(conversation.updatedAt, canonical.createdAt), unreadCount: conversation.unreadCount + Number(isNewIncoming) })
  }

  async retryPending(conversationId: string) {
    const pending = (await this.storage.listMessages(conversationId)).filter((message) => message.status === 'pending' || message.status === 'failed')
    for (const message of pending) {
      try {
        const asset = message.mediaRefId ? await this.storage.getMediaAsset(message.mediaRefId) : undefined
        const receipt = await this.transport.send(message, asset)
        const conversation = await this.storage.getConversation(conversationId)
        if (conversation) await this.storage.saveMessage({ ...message, status: receipt.status, sentAt: receipt.at, deliveredAt: receipt.status === 'delivered' ? receipt.at : undefined }, conversation)
      } catch {
        // Keep durable pending state for the next reconnect attempt.
      }
    }
  }

  async listPendingInvites() {
    return this.transport.listPendingInvites ? this.transport.listPendingInvites() : []
  }

  async respondToInvite(inviteId: string, accept: boolean) {
    if (!this.transport.respondToInvite) throw new Error('realtime-unavailable')
    const conversationId = await this.transport.respondToInvite(inviteId, accept)
    if (accept) await this.synchronize()
    return conversationId
  }

  async initializeIdentity() {
    await this.storage.migrateLocalIdentity('guardian-local-owner', this.currentUserId)
  }

  async synchronize() {
    if (!this.transport.listConversations) return
    const remote = await this.transport.listConversations()
    for (const conversation of remote) {
      const local = await this.storage.getConversation(conversation.id)
      await this.storage.saveConversation({ ...conversation, ...local, remoteState: 'synced', updatedAt: Math.max(local?.updatedAt || 0, conversation.updatedAt) })
      await this.synchronizeConversation(conversation.id)
    }
  }

  async synchronizeConversation(conversationId: string) {
    if (!this.transport.fetchMessages) return
    const messages = await this.transport.fetchMessages(conversationId)
    for (const message of messages) await this.ingestIncoming(message)
    if (this.transport.acknowledge) {
      const incomingIds = messages.filter((message) => message.senderId !== this.currentUserId && !message.deletedAt).map((message) => message.id)
      await this.transport.acknowledge(conversationId, incomingIds, 'delivered')
    }
  }

  subscribe(conversationId: string, onMessage: (message: Message) => void) {
    return this.transport.subscribe(conversationId, (message) => {
      void this.ingestIncoming(message).then(() => onMessage(message))
    })
  }

  async retryAllPending() {
    for (const conversation of await this.listConversations()) await this.retryPending(conversation.id)
  }

  getMediaAsset(id: string) { return this.storage.getMediaAsset(id) }
  exportBackup() { return this.storage.exportBackup() }
  restoreBackup(backup: MessagesBackup) { return this.storage.restoreBackup(backup) }
  isRealtimeAvailable() { return this.transport.capability === 'available' }
}
