import type { Message } from '../models/messages'

export type TransportReceipt = { status: 'sent' | 'delivered'; at: number }

export interface RealtimeTransport {
  readonly capability: 'unavailable' | 'available'
  send(message: Message): Promise<TransportReceipt>
  subscribe(onMessage: (message: Message) => void): () => void
}

export class UnavailableRealtimeTransport implements RealtimeTransport {
  readonly capability = 'unavailable' as const
  async send(): Promise<TransportReceipt> { throw new Error('realtime-unavailable') }
  subscribe(): () => void { return () => undefined }
}
