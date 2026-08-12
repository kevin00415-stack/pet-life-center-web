import type { Conversation, Message, MessagesBackup, StoredMediaAsset } from '../models/messages'
import type { MessageStorage } from './MessageStorage'

const DATABASE_NAME = 'guardian-messages-local-v1'
const DATABASE_VERSION = 1
const STORES = ['conversations', 'messages', 'media'] as const

function storageError(error?: DOMException | null) {
  return error || new Error('messages-storage-error')
}
function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(storageError(request.error))
  })
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(storageError(transaction.error))
    transaction.onabort = () => reject(storageError(transaction.error))
  })
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    if (!('indexedDB' in globalThis)) return reject(new Error('messages-storage-unavailable'))
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains('conversations')) database.createObjectStore('conversations', { keyPath: 'id' })
      if (!database.objectStoreNames.contains('messages')) {
        const messages = database.createObjectStore('messages', { keyPath: 'id' })
        messages.createIndex('conversationId', 'conversationId', { unique: false })
      }
      if (!database.objectStoreNames.contains('media')) database.createObjectStore('media', { keyPath: 'reference.id' })
    }
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => database.close()
      resolve(database)
    }
    request.onerror = () => reject(storageError(request.error))
    request.onblocked = () => reject(new Error('messages-storage-blocked'))
  })
}

async function readAll<T>(storeName: typeof STORES[number]) {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(storeName, 'readonly')
    const result = await requestResult(transaction.objectStore(storeName).getAll()) as T[]
    await transactionDone(transaction)
    return result
  } finally {
    database.close()
  }
}

async function readOne<T>(storeName: typeof STORES[number], id: string) {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(storeName, 'readonly')
    const result = await requestResult(transaction.objectStore(storeName).get(id)) as T | undefined
    await transactionDone(transaction)
    return result
  } finally {
    database.close()
  }
}

export class IndexedDbMessageStorage implements MessageStorage {
  listConversations() { return readAll<Conversation>('conversations') }
  getConversation(id: string) { return readOne<Conversation>('conversations', id) }
  getMessage(id: string) { return readOne<Message>('messages', id) }
  getMediaAsset(id: string) { return readOne<StoredMediaAsset>('media', id) }

  async listMessages(conversationId: string) {
    const database = await openDatabase()
    try {
      const transaction = database.transaction('messages', 'readonly')
      const index = transaction.objectStore('messages').index('conversationId')
      const result = await requestResult(index.getAll(conversationId)) as Message[]
      await transactionDone(transaction)
      return result
    } finally {
      database.close()
    }
  }

  async saveConversation(conversation: Conversation) {
    const database = await openDatabase()
    try {
      const transaction = database.transaction('conversations', 'readwrite')
      transaction.objectStore('conversations').put(conversation)
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  }

  async saveMessage(message: Message, conversation: Conversation) {
    const database = await openDatabase()
    try {
      const transaction = database.transaction(['messages', 'conversations'], 'readwrite')
      transaction.objectStore('messages').put(message)
      transaction.objectStore('conversations').put(conversation)
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  }

  async saveMediaMessage(asset: StoredMediaAsset, message: Message, conversation: Conversation) {
    const database = await openDatabase()
    try {
      const transaction = database.transaction(['media', 'messages', 'conversations'], 'readwrite')
      transaction.objectStore('media').put(asset)
      transaction.objectStore('messages').put(message)
      transaction.objectStore('conversations').put(conversation)
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  }

  async migrateLocalIdentity(fromUserId: string, toUserId: string) {
    if (!fromUserId || fromUserId === toUserId) return
    const database = await openDatabase()
    try {
      const transaction = database.transaction(['conversations', 'messages'], 'readwrite')
      const conversations = transaction.objectStore('conversations')
      const messages = transaction.objectStore('messages')
      const allConversations = await requestResult(conversations.getAll()) as Conversation[]
      const allMessages = await requestResult(messages.getAll()) as Message[]
      for (const conversation of allConversations) {
        if (!conversation.participantIds.includes(fromUserId)) continue
        conversations.put({
          ...conversation,
          participantIds: [...new Set(conversation.participantIds.map((id) => id === fromUserId ? toUserId : id))],
        })
      }
      for (const message of allMessages) {
        if (message.senderId === fromUserId) messages.put({ ...message, senderId: toUserId })
      }
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  }

  async exportBackup(): Promise<MessagesBackup> {
    const [conversations, messages, media] = await Promise.all([
      readAll<Conversation>('conversations'),
      readAll<Message>('messages'),
      readAll<StoredMediaAsset>('media'),
    ])
    return { format: 'guardian-messages-backup', version: 1, exportedAt: new Date().toISOString(), conversations, messages, media }
  }

  async restoreBackup(backup: MessagesBackup) {
    if (backup.format !== 'guardian-messages-backup' || backup.version !== 1 || !Array.isArray(backup.conversations) || !Array.isArray(backup.messages) || !Array.isArray(backup.media)) throw new Error('invalid-messages-backup')
    const database = await openDatabase()
    try {
      const transaction = database.transaction([...STORES], 'readwrite')
      for (const name of STORES) transaction.objectStore(name).clear()
      for (const conversation of backup.conversations) transaction.objectStore('conversations').put(conversation)
      for (const message of backup.messages) transaction.objectStore('messages').put(message)
      for (const asset of backup.media) transaction.objectStore('media').put(asset)
      await transactionDone(transaction)
    } finally {
      database.close()
    }
  }
}
