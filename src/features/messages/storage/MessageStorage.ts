import type { Conversation, Message, MessagesBackup, StoredMediaAsset } from '../models/messages'

export interface MessageStorage {
  listConversations(): Promise<Conversation[]>
  getConversation(id: string): Promise<Conversation | undefined>
  listMessages(conversationId: string): Promise<Message[]>
  getMessage(id: string): Promise<Message | undefined>
  getMediaAsset(id: string): Promise<StoredMediaAsset | undefined>
  saveConversation(conversation: Conversation): Promise<void>
  saveMessage(message: Message, conversation: Conversation): Promise<void>
  saveMediaMessage(asset: StoredMediaAsset, message: Message, conversation: Conversation): Promise<void>
  migrateLocalIdentity(fromUserId: string, toUserId: string): Promise<void>
  exportBackup(): Promise<MessagesBackup>
  restoreBackup(backup: MessagesBackup): Promise<void>
}
