import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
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
  return (
    <button
      {...props}
      type={type}
      className={classes('g-button', `g-button--${variant}`, selected && 'is-selected', className)}
      aria-pressed={selected || undefined}
    >
      {icon && <span className="g-button__icon" aria-hidden="true">{icon}</span>}
      <span className="g-button__label">{children}</span>
    </button>
  )
}

type GuardianIconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: GuardianTone
  compactVisual?: boolean
}

export function GuardianIconButton({ tone = 'neutral', compactVisual = false, className, children, type = 'button', ...props }: GuardianIconButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={classes('g-icon-button', `g-tone--${tone}`, compactVisual && 'g-icon-button--compact-visual', className)}
    >
      {children}
    </button>
  )
}

type SharedActionTileProps = {
  icon: ReactNode
  label: string
  detail?: string
  tone?: GuardianTone
  density?: 'standard' | 'compact'
  selected?: boolean
  className?: string
  testId?: string
}

type ButtonActionTileProps = SharedActionTileProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { href?: never }
type LinkActionTileProps = SharedActionTileProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> & { href: string }

export function GuardianActionTile(props: ButtonActionTileProps | LinkActionTileProps) {
  const {
    icon,
    label,
    detail,
    tone = 'neutral',
    density = 'standard',
    selected = false,
    className,
    testId,
    ...interactiveProps
  } = props
  const content = <>
    <span className="g-action-tile__icon" aria-hidden="true">{icon}</span>
    <span className="g-action-tile__copy"><b>{label}</b>{detail && <small>{detail}</small>}</span>
    {density === 'standard' && <span className="g-action-tile__arrow" aria-hidden="true">›</span>}
  </>
  const tileClass = classes('g-action-tile', `g-action-tile--${density}`, `g-tone--${tone}`, selected && 'is-selected', className)

  if ('href' in props && props.href) {
    const anchorProps = interactiveProps as AnchorHTMLAttributes<HTMLAnchorElement>
    return <a {...anchorProps} className={tileClass} href={props.href} data-testid={testId}>{content}</a>
  }

  const buttonProps = interactiveProps as ButtonHTMLAttributes<HTMLButtonElement>
  return <button {...buttonProps} type={buttonProps.type ?? 'button'} className={tileClass} data-testid={testId} aria-pressed={selected || undefined}>{content}</button>
}
