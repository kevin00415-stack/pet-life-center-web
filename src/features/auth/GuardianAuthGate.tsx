import { CaretLeft, EnvelopeSimple, LockKey } from '@phosphor-icons/react'
import { useState } from 'react'
import { GuardianButton, GuardianIconButton } from '../../components/GuardianButton'
import type { AppLocale } from '../../i18n/translations'
import { guardianAuthService, type GuardianAuthState } from './GuardianAuthService'

const copy: Record<AppLocale, { account:string; signIn:string; create:string; email:string; password:string; back:string; notConfigured:string; checkEmail:string; error:string; switchCreate:string; switchSignIn:string }> = {
  'zh-TW': { account:'Guardian 帳號',signIn:'登入',create:'建立帳號',email:'Email',password:'密碼',back:'返回',notConfigured:'Guardian Account 尚未設定完成。',checkEmail:'請檢查 Email 並完成驗證後再登入。',error:'無法完成帳號操作，請檢查資料後重試。',switchCreate:'建立新帳號',switchSignIn:'已有帳號，返回登入' },
  'zh-CN': { account:'Guardian 账号',signIn:'登录',create:'创建账号',email:'Email',password:'密码',back:'返回',notConfigured:'Guardian Account 尚未配置完成。',checkEmail:'请检查 Email 并完成验证后再登录。',error:'无法完成账号操作，请检查资料后重试。',switchCreate:'创建新账号',switchSignIn:'已有账号，返回登录' },
  'en-US': { account:'Guardian Account',signIn:'Sign in',create:'Create account',email:'Email',password:'Password',back:'Back',notConfigured:'Guardian Account is not configured.',checkEmail:'Check your email and verify the account before signing in.',error:'The account request could not be completed. Check the details and try again.',switchCreate:'Create a new account',switchSignIn:'Already have an account' },
  'ja-JP': { account:'Guardian アカウント',signIn:'ログイン',create:'アカウント作成',email:'メール',password:'パスワード',back:'戻る',notConfigured:'Guardian Account は未設定です。',checkEmail:'メールを確認し、認証後にログインしてください。',error:'アカウント操作を完了できませんでした。入力内容を確認してください。',switchCreate:'新しいアカウントを作成',switchSignIn:'アカウントをお持ちの方' },
  'ko-KR': { account:'Guardian 계정',signIn:'로그인',create:'계정 만들기',email:'이메일',password:'비밀번호',back:'뒤로',notConfigured:'Guardian Account가 아직 설정되지 않았습니다.',checkEmail:'이메일 인증을 완료한 후 로그인해 주세요.',error:'계정 요청을 완료할 수 없습니다. 입력 내용을 확인해 주세요.',switchCreate:'새 계정 만들기',switchSignIn:'이미 계정이 있습니다' },
  'de-DE': { account:'Guardian-Konto',signIn:'Anmelden',create:'Konto erstellen',email:'E-Mail',password:'Passwort',back:'Zurück',notConfigured:'Guardian Account ist nicht konfiguriert.',checkEmail:'E-Mail prüfen, Konto bestätigen und dann anmelden.',error:'Die Kontoanfrage konnte nicht abgeschlossen werden.',switchCreate:'Neues Konto erstellen',switchSignIn:'Bereits registriert' },
  'fr-FR': { account:'Compte Guardian',signIn:'Se connecter',create:'Créer un compte',email:'E-mail',password:'Mot de passe',back:'Retour',notConfigured:'Guardian Account n’est pas configuré.',checkEmail:'Vérifiez l’e-mail et confirmez le compte avant de vous connecter.',error:'La demande de compte n’a pas pu être effectuée.',switchCreate:'Créer un nouveau compte',switchSignIn:'J’ai déjà un compte' },
}
export function GuardianAuthGate({ state, locale, onBack }: { state: GuardianAuthState; locale: AppLocale; onBack: () => void }) {
  const text = copy[locale]
  const [mode, setMode] = useState<'signin'|'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  async function submit() {
    if (!email.trim() || password.length < 8) return
    setBusy(true); setNotice('')
    try {
      if (mode === 'signin') await guardianAuthService.signIn(email, password)
      else {
        const result = await guardianAuthService.signUp(email, password)
        if (!result.session) setNotice(text.checkEmail)
      }
    } catch { setNotice(text.error) }
    finally { setBusy(false) }
  }

  return <section className="messages-page guardian-auth-page" data-testid="guardian-auth-gate">
    <header className="messages-topbar"><GuardianIconButton onClick={onBack} aria-label={text.back}><CaretLeft size={22}/></GuardianIconButton><div><span>GUARDIAN OS</span><h1>{text.account}</h1></div></header>
    <main className="guardian-auth-card">
      {!state.configured ? <p role="alert">{text.notConfigured}</p> : <>
        <label><span><EnvelopeSimple size={18}/>{text.email}</span><input type="email" autoComplete="email" value={email} onChange={(event)=>setEmail(event.target.value)}/></label>
        <label><span><LockKey size={18}/>{text.password}</span><input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={8} value={password} onChange={(event)=>setPassword(event.target.value)}/></label>
        {notice && <p role="status">{notice}</p>}
        <GuardianButton variant="primary" disabled={busy || !email.trim() || password.length < 8} onClick={()=>void submit()}>{mode === 'signin' ? text.signIn : text.create}</GuardianButton>
        <GuardianButton onClick={()=>{setMode(mode === 'signin' ? 'signup' : 'signin');setNotice('')}}>{mode === 'signin' ? text.switchCreate : text.switchSignIn}</GuardianButton>
      </>}
    </main>
  </section>
}
