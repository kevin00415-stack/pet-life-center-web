import type { ButtonHTMLAttributes, ReactNode } from 'react'
import './GuardianButton.css'

export type GuardianButtonVariant = 'primary' | 'secondary' | 'danger' | 'compact'
export type GuardianTone = 'neutral' | 'active' | 'medical' | 'danger' | 'message' | 'memory' | 'info'

function classes(...values: Array<string | false | undefined>) {
  return values.filter(Boolean).join(' ')
}

type GuardianButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: GuardianButtonVariant
  selected?: boolean
  icon?: ReactNode
}

export function GuardianButton({ variant = 'secondary', selected = false, icon, className, children, type = 'button', ...props }: GuardianButtonProps) {
  return <button {...props} type={type} className={classes('g-button', `g-button--${variant}`, selected && 'is-selected', className)} aria-pressed={selected || undefined}>
    {icon && <span className="g-button__icon" aria-hidden="true">{icon}</span>}
    <span className="g-button__label">{children}</span>
  </button>
}

type GuardianIconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: GuardianTone }

export function GuardianIconButton({ tone = 'neutral', className, children, type = 'button', ...props }: GuardianIconButtonProps) {
  return <button {...props} type={type} className={classes('g-icon-button', `g-tone--${tone}`, className)}>{children}</button>
}
