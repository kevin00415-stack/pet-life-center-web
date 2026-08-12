import type { Conversation, ConversationInvite, Message, StoredMediaAsset } from '../models/messages'

export type TransportReceipt = { status: 'sent' | 'delivered'; at: number }
export type MessageReceiptState = 'delivered' | 'read'
export type RealtimeSubscription = (() => void) & { ready: Promise<void> }

export interface RealtimeTransport {
  readonly capability: 'unavailable' | 'available'
  send(message: Message, asset?: StoredMediaAsset): Promise<TransportReceipt>
  createConversation?(inviteeEmail: string, title?: string): Promise<Conversation>
  listPendingInvites?(): Promise<ConversationInvite[]>
  respondToInvite?(inviteId: string, accept: boolean): Promise<string>
  listConversations?(): Promise<Conversation[]>
  fetchMessages?(conversationId: string): Promise<Message[]>
  acknowledge?(conversationId: string, messageIds: string[], state: MessageReceiptState): Promise<void>
  subscribe(conversationId: string, onMessage: (message: Message) => void): RealtimeSubscription
}
export class UnavailableRealtimeTransport implements RealtimeTransport {
  readonly capability = 'unavailable' as const
  async send(): Promise<TransportReceipt> { throw new Error('realtime-unavailable') }
  subscribe(): RealtimeSubscription { return Object.assign(() => undefined, { ready: Promise.resolve() }) }
}
