import { GuardianButton } from '../../../components/GuardianButton'

export function ConfirmDialog({ title, body, cancel, confirm, danger = false, onCancel, onConfirm }: { title: string; body: string; cancel: string; confirm: string; danger?: boolean; onCancel: () => void; onConfirm: () => void }) {
  return <div className="messages-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}>
    <section className="messages-dialog" role="dialog" aria-modal="true" aria-labelledby="messages-dialog-title">
      <h2 id="messages-dialog-title">{title}</h2><p>{body}</p>
      <div><GuardianButton onClick={onCancel}>{cancel}</GuardianButton><GuardianButton variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirm}</GuardianButton></div>
    </section>
  </div>
}
