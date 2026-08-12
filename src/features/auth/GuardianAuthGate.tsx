import { CaretLeft, EnvelopeSimple } from '@phosphor-icons/react'
import { useState } from 'react'
import { GuardianButton, GuardianIconButton } from '../../components/GuardianButton'
import type { AppLocale } from '../../i18n/translations'
import { guardianAuthSnapshot as guardianAuthCopy } from '../../i18n/canon/authSnapshot'
import { guardianAuthService, type GuardianAuthState } from './GuardianAuthService'
import { classifyGuardianAuthError, type GuardianAuthErrorKind } from './GuardianAuthError'
import { GuardianPasswordField } from './GuardianPasswordField'
export function GuardianAuthGate({ state, locale, onBack }: { state: GuardianAuthState; locale: AppLocale; onBack: () => void }) {
  const text = guardianAuthCopy[locale]
  const [mode, setMode] = useState<'signin'|'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  function errorMessage(kind: GuardianAuthErrorKind) {
    if (kind === 'invalid_credentials') return text.invalidCredentials
    if (kind === 'email_not_confirmed') return text.emailNotConfirmed
    if (kind === 'network') return text.networkError
    if (kind === 'not_configured') return text.notConfigured
    if (kind === 'service_unavailable') return text.serviceUnavailable
    return text.error
  }

  async function submit() {
    if (!email.trim() || password.length < 8) return
    setBusy(true); setNotice('')
    try {
      if (mode === 'signin') await guardianAuthService.signIn(email, password)
      else {
        const result = await guardianAuthService.signUp(email, password)
        if (!result.session) setNotice(text.checkEmail)
      }
    } catch (error) { setNotice(errorMessage(classifyGuardianAuthError(error))) }
    finally { setBusy(false) }
  }

  return <section className="messages-page guardian-auth-page" data-testid="guardian-auth-gate">
    <header className="messages-topbar"><GuardianIconButton onClick={onBack} aria-label={text.back}><CaretLeft size={22}/></GuardianIconButton><div><span>{text.platformBrand}</span><h1>{text.account}</h1></div></header>
    <form className="guardian-auth-card" onSubmit={(event) => { event.preventDefault(); void submit() }}>
      {!state.configured ? <p role="alert">{text.notConfigured}</p> : <>
        <label><span><EnvelopeSimple size={18}/>{text.email}</span><input type="email" autoComplete="email" value={email} onChange={(event)=>setEmail(event.target.value)}/></label>
        <GuardianPasswordField label={text.password} showPasswordLabel={text.showPassword} hidePasswordLabel={text.hidePassword} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} value={password} onChange={(event)=>setPassword(event.target.value)} />
        {notice && <p role="alert">{notice}</p>}
        <GuardianButton variant="primary" type="submit" disabled={busy || !email.trim() || password.length < 8}>{mode === 'signin' ? text.signIn : text.create}</GuardianButton>
        <GuardianButton onClick={()=>{setMode(mode === 'signin' ? 'signup' : 'signin');setNotice('')}}>{mode === 'signin' ? text.switchCreate : text.switchSignIn}</GuardianButton>
      </>}
    </form>
  </section>
}
