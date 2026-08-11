import type { Conversation, Message, MessagesBackup, MessageType, StoredMediaAsset } from '../models/messages'
import type { MessageStorage } from '../storage/MessageStorage'
import type { RealtimeTransport } from '../transport/RealtimeTransport'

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
    let message: Message = { id: this.createId(), conversationId, senderId: this.currentUserId, type, ...content, createdAt: timestamp, status: 'pending' }
    const updated = { ...conversation, lastMessageId: message.id, updatedAt: timestamp }
    if (asset) await this.storage.saveMediaMessage(asset, message, updated)
    else await this.storage.saveMessage(message, updated)
    try {
      const receipt = await this.transport.send(message)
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
  }

  async ingestIncoming(message: Message) {
    const conversation = await this.getConversation(message.conversationId)
    if (!conversation) throw new Error('conversation-not-found')
    await this.storage.saveMessage(message, { ...conversation, lastMessageId: message.id, updatedAt: message.createdAt, unreadCount: conversation.unreadCount + 1 })
  }

  async retryPending(conversationId: string) {
    const pending = (await this.storage.listMessages(conversationId)).filter((message) => message.status === 'pending' || message.status === 'failed')
    for (const message of pending) {
      try {
        const receipt = await this.transport.send(message)
        const conversation = await this.storage.getConversation(conversationId)
        if (conversation) await this.storage.saveMessage({ ...message, status: receipt.status, sentAt: receipt.at, deliveredAt: receipt.status === 'delivered' ? receipt.at : undefined }, conversation)
      } catch {
        // Keep durable pending state for the next reconnect attempt.
      }
    }
  }

  getMediaAsset(id: string) { return this.storage.getMediaAsset(id) }
  exportBackup() { return this.storage.exportBackup() }
  restoreBackup(backup: MessagesBackup) { return this.storage.restoreBackup(backup) }
  isRealtimeAvailable() { return this.transport.capability === 'available' }
}
