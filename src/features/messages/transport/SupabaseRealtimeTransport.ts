import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { getGuardianSupabaseClient } from '../../../platform/supabase/client'
import type { Conversation, ConversationInvite, Message, MessageType, StoredMediaAsset } from '../models/messages'
import type { MessageReceiptState, RealtimeSubscription, RealtimeTransport, TransportReceipt } from './RealtimeTransport'

type RemoteConversation = {
  id: string
  title: string | null
  created_at: string
  updated_at: string
}

type RemoteMessage = {
  id: string
  conversation_id: string
  sender_id: string
  client_message_id: string
  message_type: MessageType
  original_text: string | null
  original_language: string | null
  client_created_at: string
  created_at: string
  deleted_at: string | null
}

type RemoteAttachment = {
  id: string
  message_id: string
  conversation_id: string
  file_name: string
  mime_type: string
  byte_size: number
  transfer_status: 'pending' | 'uploaded' | 'failed'
  created_at: string
}

type RemoteReceipt = {
  message_id: string
  user_id: string
  delivered_at: string | null
  read_at: string | null
}

function toConversation(row: RemoteConversation, currentUserId: string, participantIds: string[] = [currentUserId, 'invite:pending']): Conversation {
  const createdAt = Date.parse(row.created_at)
  return {
    id: row.id,
    participantIds,
    displayName: row.title || 'Guardian contact',
    avatarLabel: (row.title || 'GC').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    contactStatus: 'offline',
    createdAt,
    updatedAt: Date.parse(row.updated_at),
    unreadCount: 0,
    muted: false,
    pinned: false,
    remoteState: 'synced',
  }
}

function toMessage(row: RemoteMessage, currentUserId: string, attachment?: RemoteAttachment, receipts: RemoteReceipt[] = []): Message {
  const relevantReceipts = receipts.filter((receipt) => receipt.user_id !== row.sender_id)
  const readAt = relevantReceipts.map((receipt) => receipt.read_at).filter(Boolean).map((value) => Date.parse(value!)).sort((a, b) => b - a)[0]
  const deliveredAt = relevantReceipts.map((receipt) => receipt.delivered_at).filter(Boolean).map((value) => Date.parse(value!)).sort((a, b) => b - a)[0]
  const isIncoming = row.sender_id !== currentUserId
  const status = readAt ? 'read' : deliveredAt || isIncoming ? 'delivered' : 'sent'
  return {
    id: row.id,
    clientMessageId: row.client_message_id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    type: row.message_type,
    text: row.original_text || undefined,
    originalLanguage: row.original_language || undefined,
    createdAt: Date.parse(row.client_created_at),
    serverCreatedAt: Date.parse(row.created_at),
    sentAt: Date.parse(row.created_at),
    deliveredAt: deliveredAt || (isIncoming ? Date.now() : undefined),
    readAt,
    status,
    deletedAt: row.deleted_at ? Date.parse(row.deleted_at) : undefined,
    remoteAttachment: attachment ? {
      id: attachment.id,
      conversationId: attachment.conversation_id,
      kind: row.message_type === 'text' ? 'file' : row.message_type,
      fileName: attachment.file_name,
      mimeType: attachment.mime_type,
      size: attachment.byte_size,
      transferStatus: attachment.transfer_status === 'uploaded' ? 'uploaded' : attachment.transfer_status === 'failed' ? 'failed' : 'local',
      createdAt: Date.parse(attachment.created_at),
    } : undefined,
  }
}

function broadcastRecord(payload: unknown): RemoteMessage | undefined {
  if (!payload || typeof payload !== 'object') return undefined
  const outer = payload as { payload?: unknown; record?: unknown }
  const inner = outer.payload && typeof outer.payload === 'object' ? outer.payload as { record?: unknown } : outer
  const record = inner.record
  if (!record || typeof record !== 'object') return undefined
  return record as RemoteMessage
}

export class SupabaseRealtimeTransport implements RealtimeTransport {
  readonly capability = 'available' as const
  private readonly currentUserId: string
  private readonly clientPromise: Promise<SupabaseClient>

  constructor(currentUserId: string, clientPromise = getGuardianSupabaseClient()) {
    this.currentUserId = currentUserId
    this.clientPromise = clientPromise
  }

  async createConversation(inviteeEmail: string, title?: string): Promise<Conversation> {
    const client = await this.clientPromise
    const { data, error } = await client.rpc('guardian_create_conversation_with_email_invite', {
      invitee_email: inviteeEmail.trim().toLowerCase(),
      conversation_title: title?.trim() || null,
    })
    if (error || typeof data !== 'string') throw error || new Error('guardian-conversation-create-failed')
    const timestamp = Date.now()
    return {
      id: data,
      participantIds: [this.currentUserId, 'invite:pending'],
      displayName: title?.trim() || inviteeEmail.trim().toLowerCase(),
      avatarLabel: (title?.trim() || inviteeEmail).split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
      createdAt: timestamp,
      updatedAt: timestamp,
      unreadCount: 0,
      muted: false,
      pinned: false,
      remoteState: 'synced',
    }
  }

  async listPendingInvites(): Promise<ConversationInvite[]> {
    const client = await this.clientPromise
    const { data, error } = await client.from('conversation_invites')
      .select('id,conversation_id,invited_by,expires_at')
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
    if (error) throw error
    return (data || []).map((row) => ({
      id: row.id as string,
      conversationId: row.conversation_id as string,
      invitedBy: row.invited_by as string,
      expiresAt: Date.parse(row.expires_at as string),
    }))
  }

  async respondToInvite(inviteId: string, accept: boolean) {
    const client = await this.clientPromise
    const { data, error } = await client.rpc('guardian_respond_to_conversation_invite', {
      invite_id: inviteId,
      accept_invite: accept,
    })
    if (error || typeof data !== 'string') throw error || new Error('guardian-invite-response-failed')
    return data
  }

  async listConversations() {
    const client = await this.clientPromise
    const { data, error } = await client.from('conversations').select('id,title,created_at,updated_at').order('updated_at', { ascending: false })
    if (error) throw error
    const memberships = await client.from('conversation_members').select('conversation_id,user_id')
    if (memberships.error) throw memberships.error
    const participantIds = new Map<string, string[]>()
    for (const membership of (memberships.data || []) as Array<{ conversation_id: string; user_id: string }>) {
      const current = participantIds.get(membership.conversation_id) || []
      current.push(membership.user_id)
      participantIds.set(membership.conversation_id, current)
    }
    return ((data || []) as RemoteConversation[]).map((row) => toConversation(row, this.currentUserId, participantIds.get(row.id) || [this.currentUserId, 'invite:pending']))
  }

  async fetchMessages(conversationId: string) {
    const client = await this.clientPromise
    const { data, error } = await client.from('messages')
      .select('id,conversation_id,sender_id,client_message_id,message_type,original_text,original_language,client_created_at,created_at,deleted_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
    if (error) throw error
    const attachments = await client.from('message_attachments')
      .select('id,message_id,conversation_id,file_name,mime_type,byte_size,transfer_status,created_at')
      .eq('conversation_id', conversationId)
    if (attachments.error) throw attachments.error
    const receipts = await client.from('message_receipts')
      .select('message_id,user_id,delivered_at,read_at')
      .eq('conversation_id', conversationId)
    if (receipts.error) throw receipts.error
    const byMessage = new Map(((attachments.data || []) as RemoteAttachment[]).map((item) => [item.message_id, item]))
    const byReceipt = new Map<string, RemoteReceipt[]>()
    for (const receipt of (receipts.data || []) as RemoteReceipt[]) {
      const current = byReceipt.get(receipt.message_id) || []
      current.push(receipt)
      byReceipt.set(receipt.message_id, current)
    }
    return ((data || []) as RemoteMessage[]).map((row) => toMessage(row, this.currentUserId, byMessage.get(row.id), byReceipt.get(row.id)))
  }

  async acknowledge(conversationId: string, messageIds: string[], state: MessageReceiptState) {
    if (!messageIds.length) return
    const client = await this.clientPromise
    const timestamp = new Date().toISOString()
    for (const messageId of [...new Set(messageIds)]) {
      const record = {
        message_id: messageId,
        conversation_id: conversationId,
        user_id: this.currentUserId,
        delivered_at: timestamp,
        ...(state === 'read' ? { read_at: timestamp } : {}),
        updated_at: timestamp,
      }
      const inserted = await client.from('message_receipts').insert(record)
      if (!inserted.error) continue
      if (inserted.error.code !== '23505') throw inserted.error
      const update = state === 'read'
        ? { delivered_at: timestamp, read_at: timestamp, updated_at: timestamp }
        : { delivered_at: timestamp, updated_at: timestamp }
      const updated = await client.from('message_receipts')
        .update(update)
        .eq('message_id', messageId)
        .eq('user_id', this.currentUserId)
        .is(state === 'read' ? 'read_at' : 'delivered_at', null)
      if (updated.error) throw updated.error
    }
  }

  async send(message: Message, asset?: StoredMediaAsset): Promise<TransportReceipt> {
    if (message.senderId !== this.currentUserId) throw new Error('guardian-forged-sender-blocked')
    const client = await this.clientPromise
    const record = {
      id: message.id,
      conversation_id: message.conversationId,
      sender_id: this.currentUserId,
      client_message_id: message.clientMessageId || message.id,
      message_type: message.type,
      original_text: message.type === 'text' ? message.text : null,
      original_language: message.originalLanguage || null,
      client_created_at: new Date(message.createdAt).toISOString(),
    }
    const { data, error } = await client.from('messages').insert(record).select('created_at').single()
    let createdAt: string
    if (error) {
      if (error.code !== '23505') throw error
      const duplicate = await client.from('messages').select('created_at')
        .eq('sender_id', this.currentUserId)
        .eq('client_message_id', message.clientMessageId || message.id)
        .maybeSingle()
      if (duplicate.error || !duplicate.data) throw duplicate.error || error
      createdAt = duplicate.data.created_at as string
    } else {
      createdAt = data.created_at as string
    }
    if (asset) {
      const attachment = {
        id: asset.reference.id,
        message_id: message.id,
        conversation_id: message.conversationId,
        uploader_id: this.currentUserId,
        object_path: null,
        file_name: asset.reference.fileName,
        mime_type: asset.reference.mimeType,
        byte_size: asset.reference.size,
        transfer_status: 'pending',
      }
      const attachmentResult = await client.from('message_attachments').insert(attachment)
      if (attachmentResult.error && attachmentResult.error.code !== '23505') throw attachmentResult.error
    }
    return { status: 'sent', at: Date.parse(createdAt) }
  }

  subscribe(conversationId: string, onMessage: (message: Message) => void) {
    let channel: RealtimeChannel | undefined
    let active = true
    let resolveReady: () => void = () => undefined
    const ready = new Promise<void>((resolve) => { resolveReady = resolve })
    void this.clientPromise.then(async (client) => {
      await client.realtime.setAuth()
      if (!active) return
      channel = client.channel(`guardian:conversation:${conversationId}`, {
        config: { private: true, broadcast: { ack: true, self: false } },
      })
      channel.on('broadcast', { event: 'INSERT' }, (payload) => {
        const row = broadcastRecord(payload)
        if (row?.conversation_id !== conversationId) return
        if ('message_type' in row) onMessage(toMessage(row, this.currentUserId))
        else if ('message_id' in row) {
          void this.fetchMessages(conversationId).then((messages) => {
            const updated = messages.find((message) => message.id === (row as unknown as RemoteAttachment).message_id)
            if (updated) onMessage(updated)
          })
        }
      }).subscribe((status) => {
        if (status !== 'SUBSCRIBED' || !active) return
        resolveReady()
        void this.fetchMessages(conversationId).then((messages) => {
          if (active) for (const message of messages) onMessage(message)
        })
      })
    })
    return Object.assign(() => {
      active = false
      if (channel) void this.clientPromise.then((client) => client.removeChannel(channel!))
    }, { ready }) satisfies RealtimeSubscription
  }
}
