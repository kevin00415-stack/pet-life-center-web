# Guardian HQ Terminology Batch A — Final Candidates v1

Status: `AWAITING_GUARDIAN_HQ_FINAL_APPROVAL`

Scope: terminology decision evidence only. No APP, Website, Messages, Auth, Canon dictionary, route, or feature-state change is authorized by this document.

## Locked decisions carried into Batch A

- Platform brand: `Guardian OS`.
- Consumer APP display brand: `毛孩一生`.
- `Today` may use centrally registered context variants.
- Scanner remains observation-only and `RESEARCH ONLY`.
- Lost Alert remains `PLANNED`.
- Korean Life Journal `신문` is rejected. It means “newspaper” and must never become a Guardian canonical term.

## Seven-locale final candidates

`†` means `REQUIRES_NATIVE_REVIEW` before release lock. It is a candidate, not a claim of completed native-language review.

| Concept ID | zh-TW | zh-CN | en-US | ja-JP | ko-KR | de-DE | fr-FR |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `guardian.health` | 健康 | 健康 | Health | 健康 | 건강 | Gesundheit | Santé |
| `guardian.reminder` | 提醒 | 提醒 | Reminders | リマインダー | 리마인더† | Erinnerungen | Rappels |
| `guardian.life_journal` | 生活日誌 | 生活日志 | Life Journal | 暮らしの記録† | 생활 기록† | Alltagstagebuch† | Journal du quotidien† |
| `guardian.messages` | 訊息 | 消息 | Messages | メッセージ | 메시지 | Nachrichten | Messages |
| `guardian.privacy` | 隱私權 | 隐私 | Privacy | プライバシー | 개인정보 보호 | Datenschutz | Confidentialité |
| `guardian.terms` | 使用條款 | 使用条款 | Terms of Use | 利用規約† | 이용약관† | Nutzungsbedingungen† | Conditions d’utilisation† |
| `guardian.today` | 今日 | 今天 | Today | 今日 | 오늘 | Heute | Aujourd’hui |
| `guardian.scanner` | Guardian 動作掃描 | Guardian 动作扫描 | Guardian Motion Scan | Guardian モーションスキャン† | Guardian 동작 스캔† | Guardian Bewegungsanalyse† | Analyse des mouvements Guardian† |
| `guardian.lost_alert` | 走失警示 | 走失警报 | Lost Pet Alert | 迷子ペットアラート† | 반려동물 실종 알림† | Vermisstenalarm für Tiere† | Alerte de disparition d’un animal† |
| `guardian.brand.platform` | Guardian OS | Guardian OS | Guardian OS | Guardian OS | Guardian OS | Guardian OS | Guardian OS |
| `guardian.brand.consumer_app` | 毛孩一生 | 毛孩一生 | 毛孩一生 | 毛孩一生 | 毛孩一生 | 毛孩一生 | 毛孩一生 |

## Quality and context assessment

| Concept | Native naturalness | Mobile UI length | Professional / veterinary context | Context exception |
| --- | --- | --- | --- | --- |
| Health | The seven base terms are common native UI terms. | Short in every locale. | Neutral and suitable for owner and professional workspaces; medical conclusions must come from separate reviewed copy. | No. Compound concepts such as Health Timeline must retain this base term. |
| Reminder | zh/en/ja/de/fr candidates are conventional UI terms. Korean `리마인더` is more precise than generic notification `알림`, but requires native review. | Short to medium. German is longest but acceptable for navigation/card labels. | Describes scheduling only; it does not imply clinical instruction or guaranteed delivery. | Yes. Website may use a registered “Care reminders” variant. It may not redefine the base concept. |
| Life Journal | Chinese and English are natural. Japanese, Korean, German, and French candidates deliberately describe daily-life records rather than clinical records, but require native review. | Full terms are medium to long. Compact navigation variants are required for de/fr and recommended for all locales. | Keeps observations and memories distinct from clinical records. `신문` is prohibited. | Yes. Compact candidates: `日誌` / `日志` / `Journal` / `記録`† / `기록`† / `Tagebuch`† / `Journal`†. |
| Messages | All seven terms are common native UI labels. | Short to medium; German remains acceptable. | Neutral communication term. Conversation membership remains separate from Pet-data authorization. | No product-name exception. Singular/plural changes are grammatical, not independent terminology. |
| Privacy | Base labels are natural, concise settings terms. | Short to medium. Korean is the longest but acceptable. | Appropriate for product navigation; it does not by itself name the legal document. | Yes. Full legal titles are registered separately below. |
| Terms | Candidates match a “Terms of Use” document. | Medium; German/French need responsive wrapping outside compact navigation. | Legal—not veterinary—terminology. All locales remain subject to legal review. | No Terms of Service exception is currently justified. See legal identity finding below. |
| Today | All localized navigation candidates are common and compact. | Short in every locale. | Neutral dashboard time context; locale date formatting remains CLDR/Intl responsibility. | Yes. Navigation uses localized Today; page/product heading may use invariant `Guardian Today`. |
| Scanner | Candidates preserve motion observation and avoid disease or diagnosis language. | Full titles are long in de/fr; use card/page heading wrapping. Compact action is required. | Must describe landmarks, movement, symmetry, continuity, and change—not normal/abnormal medical conclusions. | Yes. Compact action candidates: `掃描` / `扫描` / `Scan` / `スキャン`† / `스캔`† / `Scan`† / `Scanner`†. Status remains `RESEARCH ONLY`. |
| Lost Alert | Chinese and English are direct. ja/ko/de/fr need native review because “missing”, “lost”, and alert terminology carry different product expectations. | Full de/fr labels are too long for compact navigation. | Must not imply rescue, location accuracy, connected hardware, or government notification. | Yes, but only when the PLANNED UI is approved. Proposed compact candidates: `走失` / `走失` / `Lost Alert` / `迷子`† / `실종 알림`† / `Vermisst`† / `Alerte disparition`†. |
| Brand naming | Both approved names are invariant proper names, not runtime translations. | `Guardian OS` is short. `毛孩一生` requires adequate glyph support but is compact. | `Guardian OS` identifies the ecosystem; `毛孩一生` identifies the consumer APP. Neither changes legal operator/product ownership. | Required and approved: platform vs consumer display context. Project codename `毛孩生活中心` is not a third public brand. |

## Registered context candidates

| Concept ID | Context | Candidate rule | Status |
| --- | --- | --- | --- |
| `guardian.today` | `navigation` | Use the localized seven-locale candidate. | Approved direction; final rows await Batch A approval. |
| `guardian.today` | `page_title` | Use `Guardian Today` in every locale. | Approved controlled exception. |
| `guardian.life_journal` | `navigation_compact` | Use the compact candidates listed above; full page title keeps the full concept. | `REQUIRES_NATIVE_REVIEW` for ja/ko/de/fr. |
| `guardian.reminder` | `website_feature_title` | Locale-native equivalent of “Care reminders”; the underlying concept remains Reminder. | Requires later Website copy review. |
| `guardian.privacy` | `legal_document_title` | `隱私權政策` / `隐私政策` / `Privacy Policy` / `プライバシーポリシー`† / `개인정보 처리방침`† / `Datenschutzerklärung`† / `Politique de confidentialité`†. | `LEGAL_REVIEW_REQUIRED`; ja/ko/de/fr also require native review. |
| `guardian.scanner` | `home_action_compact` | Use the compact Scan candidates listed above. | Status label must remain `RESEARCH ONLY`. |
| `guardian.lost_alert` | `compact_action` | No active entry is approved. Candidate compact terms are reserved only. | `PLANNED`; no feature activation. |
| `guardian.brand.platform` | `platform_identity` | `Guardian OS`. | HQ locked. |
| `guardian.brand.consumer_app` | `consumer_app_display` | `毛孩一生`. | HQ locked. |

## Terms of Use / Terms of Service identity finding

Repository evidence supports one intended legal surface, not two separate documents:

- The only full Terms document is `TERMS_OF_USE_zh-TW.md`.
- Its heading is `使用條款—發布草案`.
- The APP uses `Terms of Use` equivalents.
- The Website “Terms of Service” wording points to its own `#terms` summary card; no separate Terms of Service file, route, or independent legal text was found.

Batch A conclusion: Website `Terms of Service` is a naming drift candidate for the same intended Terms of Use document. Do not establish a second concept from current evidence. This is not legal approval: the document remains `LEGAL_REVIEW_REQUIRED`, `REGISTRATION_PENDING`, and contains unresolved operator/jurisdiction fields. If legal counsel later creates distinct Terms of Service and Terms of Use documents, they must receive separate concept IDs and cannot share this canonical term silently.

## Release-quality decision

| Locale | Batch A language confidence | Remaining gate |
| --- | --- | --- |
| zh-TW | High for product UI candidates; legal titles still require legal review. | HQ row approval + legal review where applicable. |
| zh-CN | High for product UI candidates; legal titles still require legal review. | HQ row approval + legal review where applicable. |
| en-US | High for product UI candidates; legal titles still require legal review. | HQ row approval + legal review where applicable. |
| ja-JP | Common single-word UI labels are high confidence; Life Journal, Scanner, Lost Alert, and legal terminology are not claimed as native-reviewed. | `REQUIRES_NATIVE_REVIEW` for marked entries. |
| ko-KR | Common single-word UI labels are high confidence; Reminder precision, Life Journal, Scanner, Lost Alert, and legal terminology need review. | `REQUIRES_NATIVE_REVIEW` for marked entries. `신문` is prohibited. |
| de-DE | Common single-word UI labels are high confidence; Life Journal, Scanner, Lost Alert, and legal wording need review for product tone and responsive fit. | `REQUIRES_NATIVE_REVIEW` for marked entries. |
| fr-FR | Common single-word UI labels are high confidence; Life Journal, Scanner, Lost Alert, and legal wording need review for product tone and responsive fit. | `REQUIRES_NATIVE_REVIEW` for marked entries. |

No candidate in this document is authorized for automatic dictionary replacement. Finalization sequence remains: HQ row approval → required native/legal review → controlled dictionary change → seven-locale tests → 393px HQ Preview → Git preservation.
