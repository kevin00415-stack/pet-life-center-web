export type MessageType = 'text' | 'image' | 'video' | 'file'
export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'read' | 'failed'
export type MediaTransferStatus = 'local' | 'uploading' | 'uploaded' | 'failed'

export type Conversation = {
  id: string
  participantIds: string[]
  displayName: string
  avatarLabel: string
  contactStatus?: string
  createdAt: number
  updatedAt: number
  lastMessageId?: string
  unreadCount: number
  muted: boolean
  pinned: boolean
  deletedAt?: number
  remoteState?: 'local' | 'synced'
}
export type Message = {
  id: string
  clientMessageId?: string
  conversationId: string
  senderId: string
  type: MessageType
  text?: string
  originalLanguage?: string
  mediaRefId?: string
  remoteAttachment?: MediaReference
  createdAt: number
  sentAt?: number
  deliveredAt?: number
  readAt?: number
  status: MessageStatus
  deletedAt?: number
  serverCreatedAt?: number
}

export type MediaReference = {
  id: string
  conversationId: string
  kind: Exclude<MessageType, 'text'>
  fileName: string
  mimeType: string
  size: number
  transferStatus: MediaTransferStatus
  createdAt: number
  remoteUrl?: string
}

export type StoredMediaAsset = { reference: MediaReference; blob: Blob }

export type ConversationInvite = {
  id: string
  conversationId: string
  invitedBy: string
  expiresAt: number
}

export type MessagesBackup = {
  format: 'guardian-messages-backup'
  version: 1
  exportedAt: string
  conversations: Conversation[]
  messages: Message[]
  media: StoredMediaAsset[]
}
