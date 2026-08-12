import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, test, vi } from 'vitest'
import type { Message } from '../models/messages'
import { SupabaseRealtimeTransport } from '../transport/SupabaseRealtimeTransport'

const currentUserId = '11111111-1111-4111-8111-111111111111'
const conversationId = '22222222-2222-4222-8222-222222222222'

function message(overrides: Partial<Message> = {}): Message {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    clientMessageId: '33333333-3333-4333-8333-333333333333',
    conversationId,
    senderId: currentUserId,
    type: 'text',
    text: 'Guardian realtime',
    originalLanguage: 'en-US',
    createdAt: 1_000,
    status: 'pending',
    ...overrides,
  }
}

describe('SupabaseRealtimeTransport', () => {
  test('derives the sender from the authenticated identity and rejects a forged sender before network access', async () => {
    const client = Promise.resolve({} as SupabaseClient)
    const transport = new SupabaseRealtimeTransport(currentUserId, client)
    await expect(transport.send(message({ senderId: '44444444-4444-4444-8444-444444444444' }))).rejects.toThrow('guardian-forged-sender-blocked')
  })

  test('writes the durable message before reporting sent', async () => {
    const single = vi.fn().mockResolvedValue({ data: { created_at: new Date(2_000).toISOString() }, error: null })
    const select = vi.fn(() => ({ single }))
    const insert = vi.fn(() => ({ select }))
    const from = vi.fn(() => ({ insert }))
    const transport = new SupabaseRealtimeTransport(currentUserId, Promise.resolve({ from } as unknown as SupabaseClient))
    await expect(transport.send(message())).resolves.toEqual({ status: 'sent', at: 2_000 })
    expect(from).toHaveBeenCalledWith('messages')
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      sender_id: currentUserId,
      client_message_id: '33333333-3333-4333-8333-333333333333',
      original_text: 'Guardian realtime',
      original_language: 'en-US',
    }))
  })

  test('uses a private conversation-scoped Broadcast channel', async () => {
    const subscribe = vi.fn()
    const on = vi.fn(function (this: unknown) { return this })
    const channelValue = { on, subscribe }
    const channel = vi.fn(() => channelValue)
    const setAuth = vi.fn().mockResolvedValue(undefined)
    const removeChannel = vi.fn().mockResolvedValue('ok')
    const transport = new SupabaseRealtimeTransport(currentUserId, Promise.resolve({ channel, realtime: { setAuth }, removeChannel } as unknown as SupabaseClient))
    const cleanup = transport.subscribe(conversationId, vi.fn())
    await vi.waitFor(() => expect(subscribe).toHaveBeenCalled())
    expect(setAuth).toHaveBeenCalled()
    expect(channel).toHaveBeenCalledWith(`guardian:conversation:${conversationId}`, {
      config: { private: true, broadcast: { ack: true, self: false } },
    })
    cleanup()
    await vi.waitFor(() => expect(removeChannel).toHaveBeenCalledWith(channelValue))
  })

  test('lists only pending non-expired invites and responds through the bounded RPC', async () => {
    const order = vi.fn().mockResolvedValue({ data: [{ id: 'invite-1', conversation_id: conversationId, invited_by: currentUserId, expires_at: new Date(4_000).toISOString() }], error: null })
    const gt = vi.fn(() => ({ order }))
    const eq = vi.fn(() => ({ gt }))
    const select = vi.fn(() => ({ eq }))
    const from = vi.fn(() => ({ select }))
    const rpc = vi.fn().mockResolvedValue({ data: conversationId, error: null })
    const transport = new SupabaseRealtimeTransport(currentUserId, Promise.resolve({ from, rpc } as unknown as SupabaseClient))

    await expect(transport.listPendingInvites()).resolves.toEqual([{ id: 'invite-1', conversationId, invitedBy: currentUserId, expiresAt: 4_000 }])
    expect(eq).toHaveBeenCalledWith('status', 'pending')
    await expect(transport.respondToInvite('invite-1', true)).resolves.toBe(conversationId)
    expect(rpc).toHaveBeenCalledWith('guardian_respond_to_conversation_invite', { invite_id: 'invite-1', accept_invite: true })
  })

  test('derives delivered and read state only from another participant receipt', async () => {
    const remote = {
      id: message().id,
      conversation_id: conversationId,
      sender_id: currentUserId,
      client_message_id: message().id,
      message_type: 'text',
      original_text: 'Guardian realtime',
      original_language: 'en-US',
      client_created_at: new Date(1_000).toISOString(),
      created_at: new Date(2_000).toISOString(),
      deleted_at: null,
    }
    const from = vi.fn((table: string) => {
      if (table === 'messages') return { select: () => ({ eq: () => ({ order: async () => ({ data: [remote], error: null }) }) }) }
      if (table === 'message_attachments') return { select: () => ({ eq: async () => ({ data: [], error: null }) }) }
      return { select: () => ({ eq: async () => ({ data: [{ message_id: remote.id, user_id: '44444444-4444-4444-8444-444444444444', delivered_at: new Date(3_000).toISOString(), read_at: new Date(4_000).toISOString() }], error: null }) }) }
    })
    const transport = new SupabaseRealtimeTransport(currentUserId, Promise.resolve({ from } as unknown as SupabaseClient))
    await expect(transport.fetchMessages(conversationId)).resolves.toEqual([
      expect.objectContaining({ id: remote.id, status: 'read', deliveredAt: 3_000, readAt: 4_000 }),
    ])
  })

  test('updates an existing receipt without changing its authenticated identity', async () => {
    const is = vi.fn().mockResolvedValue({ error: null })
    const secondEq = vi.fn(() => ({ is }))
    const firstEq = vi.fn(() => ({ eq: secondEq }))
    const update = vi.fn(() => ({ eq: firstEq }))
    const insert = vi.fn().mockResolvedValue({ error: { code: '23505' } })
    const from = vi.fn(() => ({ insert, update }))
    const transport = new SupabaseRealtimeTransport(currentUserId, Promise.resolve({ from } as unknown as SupabaseClient))
    await transport.acknowledge(conversationId, [message().id], 'read')
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: currentUserId, delivered_at: expect.any(String), read_at: expect.any(String) }))
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ delivered_at: expect.any(String), read_at: expect.any(String) }))
    expect(firstEq).toHaveBeenCalledWith('message_id', message().id)
    expect(secondEq).toHaveBeenCalledWith('user_id', currentUserId)
    expect(is).toHaveBeenCalledWith('read_at', null)
  })
})
