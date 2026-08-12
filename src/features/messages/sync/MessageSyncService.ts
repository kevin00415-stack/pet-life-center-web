import type { Message } from '../models/messages'
import type { MessagesRepository } from '../repository/MessagesRepository'

export class MessageSyncService {
  private readonly repository: MessagesRepository
  private onlineListener?: () => void

  constructor(repository: MessagesRepository) {
    this.repository = repository
  }

  start(onChange: (conversationId?: string) => void | Promise<void>) {
    const subscriptions = new Map<string, () => void>()
    let active = true
    const reconcile = async () => {
      try {
        await this.repository.synchronize()
        if (!active) return
        const conversations = await this.repository.listConversations()
        for (const conversation of conversations) {
          if (subscriptions.has(conversation.id)) continue
          subscriptions.set(conversation.id, this.repository.subscribe(conversation.id, async (_message: Message) => {
            if (active) { await this.repository.synchronizeConversation(conversation.id); await onChange(conversation.id) }
          }))
        }
        await this.repository.retryAllPending()
        if (active) await onChange()
      } catch {
        // Local IndexedDB remains authoritative while the network or session is unavailable.
      }
    }
    this.onlineListener = () => { void reconcile() }
    globalThis.addEventListener?.('online', this.onlineListener)
    void reconcile()
    return () => {
      active = false
      if (this.onlineListener) globalThis.removeEventListener?.('online', this.onlineListener)
      for (const unsubscribe of subscriptions.values()) unsubscribe()
    }
  }
}
