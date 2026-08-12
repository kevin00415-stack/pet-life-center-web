import { CaretLeft, Translate } from '@phosphor-icons/react'
import { GuardianButton, GuardianIconButton } from '../../../components/GuardianButton'

export function MessagesTranslationPreview({ onExit }: { onExit: () => void }) {
  return <section className="messages-page chat-room-page translation-preview-page" data-testid="messages-translation-preview">
    <header className="chat-topbar"><GuardianIconButton onClick={onExit} aria-label="Back"><CaretLeft size={22}/></GuardianIconButton><span className="messages-avatar">YT</span><div><h1>Yuki Tanaka</h1><p>Translation UI review</p></div></header>
    <p className="translation-fixture-banner"><Translate size={15}/> STATIC UI FIXTURE · NO PROVIDER · NO TEXT SENT</p>
    <main className="message-thread">
      <div className="day-separator"><span>Today</span></div>
      <article className="message-row is-incoming"><div className="message-bubble translation-bubble">
        <p lang="ja">今日は散歩が楽しかったです。</p>
        <div className="translation-divider"/><small>Translated preview · Japanese → 繁體中文</small>
        <p lang="zh-Hant">今天散步很開心。</p>
        <GuardianButton variant="compact">View original</GuardianButton>
        <footer><time>10:24</time><span>STATIC FIXTURE</span></footer>
      </div></article>
      <article className="message-row is-outgoing"><div className="message-bubble translation-bubble">
        <p>Thanks for the update.</p>
        <small className="translation-unavailable">Translation unavailable · provider not configured</small>
        <footer><time>10:25</time><span>Pending offline</span></footer>
      </div></article>
      <article className="message-row is-incoming"><div className="message-bubble translation-bubble">
        <p>Translating…</p><div className="translation-skeleton" aria-hidden="true"/>
        <footer><time>10:26</time><span>UI STATE ONLY</span></footer>
      </div></article>
    </main>
    <footer className="translation-preview-footer">Runtime status: UNAVAILABLE / NOT CONFIGURED</footer>
  </section>
}
