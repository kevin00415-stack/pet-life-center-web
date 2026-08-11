import { ArrowUp, Camera, File, Image, VideoCamera } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { GuardianIconButton } from '../../../components/GuardianButton'

export function MessageComposer({ copy, onSend, onMedia }: { copy: Record<string, string>; onSend: (text: string) => Promise<void>; onMedia: (type: 'image' | 'video' | 'file', file: File) => Promise<void> }) {
  const [text, setText] = useState('')
  const photo = useRef<HTMLInputElement>(null); const camera = useRef<HTMLInputElement>(null); const video = useRef<HTMLInputElement>(null); const file = useRef<HTMLInputElement>(null)
  async function submit() { if (!text.trim()) return; const value = text; setText(''); await onSend(value) }
  async function picked(type: 'image' | 'video' | 'file', input: HTMLInputElement) { const selected = input.files?.[0]; input.value = ''; if (selected) await onMedia(type, selected) }
  return <footer className="message-composer" data-testid="message-composer">
    <div className="composer-tools">
      <GuardianIconButton onClick={() => photo.current?.click()} aria-label={copy.photo}><Image size={20} /></GuardianIconButton>
      <GuardianIconButton onClick={() => camera.current?.click()} aria-label={copy.camera}><Camera size={20} /></GuardianIconButton>
      <GuardianIconButton onClick={() => video.current?.click()} aria-label={copy.video}><VideoCamera size={20} /></GuardianIconButton>
      <GuardianIconButton onClick={() => file.current?.click()} aria-label={copy.attachment}><File size={20} /></GuardianIconButton>
    </div>
    <textarea rows={1} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submit() } }} placeholder={copy.typingPlaceholder} aria-label={copy.message} />
    <GuardianIconButton tone="active" className="composer-send" onClick={() => void submit()} disabled={!text.trim()} aria-label={copy.send}><ArrowUp size={20} weight="bold" /></GuardianIconButton>
    <input ref={photo} hidden type="file" accept="image/*" onChange={(event) => void picked('image', event.currentTarget)} />
    <input ref={camera} hidden type="file" accept="image/*" capture="environment" onChange={(event) => void picked('image', event.currentTarget)} />
    <input ref={video} hidden type="file" accept="video/*" onChange={(event) => void picked('video', event.currentTarget)} />
    <input ref={file} hidden type="file" onChange={(event) => void picked('file', event.currentTarget)} />
  </footer>
}
