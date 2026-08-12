import { Eye, EyeSlash, LockKey } from '@phosphor-icons/react'
import { useId, useRef, useState, type InputHTMLAttributes, type MouseEvent } from 'react'
import { GuardianIconButton } from '../../components/GuardianButton'

type GuardianPasswordFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string
  showPasswordLabel: string
  hidePasswordLabel: string
}

export function GuardianPasswordField({
  id,
  label,
  showPasswordLabel,
  hidePasswordLabel,
  ...inputProps
}: GuardianPasswordFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const inputRef = useRef<HTMLInputElement>(null)
  const [visible, setVisible] = useState(false)

  function toggleVisibility(event: MouseEvent<HTMLButtonElement>) {
    setVisible((current) => !current)
    if (event.detail > 0) inputRef.current?.focus({ preventScroll: true })
  }

  return <div className="guardian-password-field">
    <label htmlFor={inputId}><span><LockKey size={18} aria-hidden="true" />{label}</span></label>
    <div className="guardian-password-control">
      <input {...inputProps} id={inputId} ref={inputRef} type={visible ? 'text' : 'password'} />
      <GuardianIconButton
        className="guardian-password-toggle"
        compactVisual
        aria-label={visible ? hidePasswordLabel : showPasswordLabel}
        aria-pressed={visible}
        onPointerDown={(event) => event.preventDefault()}
        onClick={toggleVisibility}
      >
        {visible ? <EyeSlash size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
      </GuardianIconButton>
    </div>
  </div>
}
