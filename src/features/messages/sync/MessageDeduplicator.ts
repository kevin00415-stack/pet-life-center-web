import type { Message } from '../models/messages'

export function chooseCanonicalMessage(existing: Message | undefined, incoming: Message) {
  if (!existing) return incoming
  if (existing.id === incoming.id || (existing.clientMessageId && existing.clientMessageId === incoming.clientMessageId)) {
    return {
      ...existing,
      ...incoming,
      createdAt: existing.createdAt,
      status: incoming.status === 'sent' && existing.status === 'read' ? 'read' : incoming.status,
      deletedAt: existing.deletedAt ?? incoming.deletedAt,
    } satisfies Message
  }
  return incoming
}
