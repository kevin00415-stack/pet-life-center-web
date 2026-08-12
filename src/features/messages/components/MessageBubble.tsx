import { DotsThree, File, Image as ImageIcon, VideoCamera } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { GuardianButton, GuardianIconButton } from '../../../components/GuardianButton'
import type { AppLocale } from '../../../i18n/translations'
import type { Message, StoredMediaAsset } from '../models/messages'
import type { MessagesRepository } from '../repository/MessagesRepository'

function MediaContent({ asset, reference, type }: { asset?: StoredMediaAsset; reference?: StoredMediaAsset['reference']; type: Message['type'] }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!asset || (type !== 'image' && type !== 'video')) return
    const next = URL.createObjectURL(asset.blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [asset, type])
  if (!asset && reference) return <span className="message-file"><File size={22} /><span><b>{reference.fileName}</b><small>{Math.max(1, Math.round(reference.size / 1024))} KB · reference pending</small></span></span>
  if (!asset) return null
  if (type === 'image' && url) return <img className="message-media-preview" src={url} alt={asset.reference.fileName} />
  if (type === 'video' && url) return <video className="message-media-preview" src={url} controls preload="metadata" aria-label={asset.reference.fileName} />
  return <span className="message-file"><File size={22} /><span><b>{asset.reference.fileName}</b><small>{Math.max(1, Math.round(asset.reference.size / 1024))} KB</small></span></span>
}
export function MessageBubble({ message, repository, locale, copy, onDelete }: { message: Message; repository: MessagesRepository; locale: AppLocale; copy: Record<string, string>; onDelete: () => void }) {
  const outgoing = message.senderId === repository.currentUserId
  const [menu, setMenu] = useState(false)
  const [asset, setAsset] = useState<StoredMediaAsset>()
  useEffect(() => { if (message.mediaRefId) void repository.getMediaAsset(message.mediaRefId).then(setAsset) }, [message.mediaRefId, repository])
  const Icon = message.type === 'image' ? ImageIcon : message.type === 'video' ? VideoCamera : File
  const reference = asset?.reference || message.remoteAttachment
  return <article className={`message-row ${outgoing ? 'is-outgoing' : 'is-incoming'}`} data-testid={`message-${message.id}`} onContextMenu={(event) => { event.preventDefault(); if (outgoing) setMenu(true) }}>
    <div className="message-bubble">
      {message.type !== 'text' && <div className="message-media"><span className="message-media-label"><Icon size={14} />{reference?.fileName}</span><MediaContent asset={asset} reference={reference} type={message.type} /></div>}
      {message.text && <p>{message.text}</p>}
      <footer><time>{new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(message.createdAt)}</time><span>{copy[message.status] || message.status}</span></footer>
    </div>
    {outgoing && <GuardianIconButton className="message-more" onClick={() => setMenu((value) => !value)} aria-label={copy.more}><DotsThree size={18} weight="bold" /></GuardianIconButton>}
    {menu && <div className="message-menu" role="menu"><GuardianButton variant="danger" onClick={() => { setMenu(false); onDelete() }}>{copy.deleteForMe}</GuardianButton><GuardianButton disabled>{copy.recallUnavailable}</GuardianButton></div>}
  </article>
}
