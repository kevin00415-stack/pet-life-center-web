# Guardian HQ Terminology Decision Table v1

Status: `HQ DECISION REQUIRED — NO DICTIONARY CHANGES APPLIED`

This table is a proposal for Guardian HQ review. It does not modify the APP, Website, Messages, Auth, or Canon snapshots. Japanese, Korean, German, and French recommendations require native-language release review before they become approved product copy.

## Recommended canonical terminology

| Concept ID | Primary contexts | zh-TW | zh-CN | en-US | ja-JP | ko-KR | de-DE | fr-FR | Context exception required? |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `guardian.health` | Primary navigation, health workspace, section titles | 健康 | 健康 | Health | 健康 | 건강 | Gesundheit | Santé | No. Compound labels such as Health Timeline retain this base term. |
| `guardian.reminder` | Navigation, reminder list, reminder editor | 提醒 | 提醒 | Reminders | リマインダー | 알림 | Erinnerungen | Rappels | Yes. Website feature prose may add an approved care modifier, but must not replace the base concept. |
| `guardian.life_journal` | Journal page, memories/timeline entry, professional summaries | 生活日誌 | 生活日记 | Life Journal | 暮らしの記録 | 생활 기록 | Lebenstagebuch | Journal de vie | Yes. A compact navigation variant may be registered separately where width requires it. |
| `guardian.messages` | Home action, conversation list, professional communication | 訊息 | 消息 | Messages | メッセージ | 메시지 | Nachrichten | Messages | No. Singular Message remains grammatical content, not a product-name variant. |
| `guardian.lost_alert` | Lost Mode, alert creation, alert status | 走失警示 | 走失警报 | Lost Pet Alert | 迷子ペットアラート | 반려동물 실종 알림 | Vermisstenalarm für Tiere | Alerte animal perdu | Not yet. The feature is PLANNED; add compact/action exceptions only when its UI is approved. |
| `guardian.scanner` | Full feature title, research gate, result header | Guardian 動作掃描 | Guardian 动作扫描 | Guardian Motion Scan | Guardian モーションスキャン | Guardian 동작 스캔 | Guardian Bewegungsanalyse | Analyse des mouvements Guardian | Yes. Compact action uses the locale’s short Scan label; the full title remains observation-focused and non-diagnostic. |
| `guardian.today` | Primary navigation, Today dashboard title | 今日 | 今天 | Today | 今日 | 오늘 | Heute | Aujourd’hui | Yes. Page-title exception: `Guardian Today`; compact navigation uses the localized canonical term. |
| `guardian.privacy` | Settings link, privacy surface, legal document | 隱私權 | 隐私 | Privacy | プライバシー | 개인정보 보호 | Datenschutz | Confidentialité | Yes. The legal document title uses the approved full `Privacy Policy` variant per locale. |
| `guardian.terms` | Settings link, legal surface/document | 使用條款 | 使用条款 | Terms of Use | 利用規約 | 이용 약관 | Nutzungsbedingungen | Conditions d’utilisation | No. `Terms of Service` is drift unless HQ creates a separate legal concept. |
| `guardian.brand.platform` | Guardian ecosystem, professional workspaces, system identity | Guardian OS | Guardian OS | Guardian OS | Guardian OS | Guardian OS | Guardian OS | Guardian OS | Yes. Consumer App display brand is a distinct approved context, not a translation. |
| `guardian.brand.consumer_app` | Consumer-facing App display brand | 毛孩一生 | 毛孩一生 | 毛孩一生 | 毛孩一生 | 毛孩一生 | 毛孩一生 | 毛孩一生 | Yes. Proper-name display is invariant; `Guardian OS` may appear as the platform descriptor. |

## Current-source comparison and recommendation rationale

| Concept | APP current wording | Website current wording | Messages/Auth current wording | Recommendation and reason |
| --- | --- | --- | --- | --- |
| Health | All seven APP locales already use natural equivalents of Health. | Website feature heading currently means Daily observations rather than Health. | Not applicable. | Keep APP wording. Treat Daily observations as a separate content concept, not a replacement for Health. |
| Reminder | zh-TW `提醒`; zh-CN/de-DE/fr-FR currently contain English `Reminder`; other locales vary naturally. | Uses care-modified variants such as Care reminders, Pflege-Reminder, and Reminder de soins. | Messages has no Reminder product label. | Use native base terms. Register the Website care modifier only where it improves meaning and remains grammatically natural. |
| Life Journal | APP ranges from `紀錄`, `Journal`, `Life Journal`, `ジャーナル`, and an incorrect Korean `신문`. | Website uses English `Life Journal` in all seven locales. | Not applicable. | Use a full native canonical term. Register compact navigation variants instead of forcing English or a literal machine-style form. Korean `신문` means newspaper and is a high-priority drift candidate. |
| Messages | Existing seven-locale Messages title aligns with the proposed terms. | No dedicated Website product term identified. | Messages owns 47 locale fields; Auth does not redefine Messages. | Preserve current Messages title terms. Future Vet/Organization workspaces consume the same concept ID. |
| Lost Alert | No approved seven-locale product copy; only a `lost-pet` scenario identifier exists. | No completed runtime copy identified. | Not applicable. | Use explicit pet-loss language; do not imply live tracking or active hardware. Keep PLANNED until the feature gate changes. |
| Scanner | Home action is localized as short Scan/Scanner terms. Full research-gate title is hardcoded `Guardian Motion Scanner`. | No completed Scanner Website term identified. | Not applicable. | Use native full motion-analysis terminology plus a registered compact action. Avoid medical diagnosis wording and generic multi-purpose scanner language. |
| Today | Navigation is localized; zh-CN currently uses `今日`. | Page title is `Guardian Today` in every locale. | Not applicable. | Use natural compact navigation (`今天` for zh-CN) and register `Guardian Today` as the page-title product variant. |
| Privacy | APP uses concise navigation labels. | Website uses full Privacy Policy titles. | Auth privacy boundary is functional copy, not the legal title. | Keep concise labels and register full legal-document variants. German legal title should be reviewed as `Datenschutzerklärung`, not a literal policy calque. |
| Terms | APP uses Terms of Use equivalents. | Website uses Terms of Service equivalents in several locales. | Not applicable. | Standardize on Terms of Use unless legal review explicitly defines a distinct Terms of Service document. Do not silently treat them as synonyms. |
| Brand naming | APP uses 毛孩生活中心 / Maohai Life Center and localized transliterations. | Website uses 毛孩生活中心 / Pet Life Center and localized variants. | Auth uses `Guardian Account`; Messages uses `GUARDIAN OS`. | Lock `Guardian OS` as platform brand and separately register consumer display brand `毛孩一生`, preserving the project’s existing brand rule. Existing Life Center names remain drift candidates until HQ decides their legal/product role. |

## Proposed context exceptions

| Concept ID | Context | Approved candidate | Reason |
| --- | --- | --- | --- |
| `guardian.today` | `navigation` | Locale-specific compact Today term | Mobile navigation requires a short native label. |
| `guardian.today` | `page_title` | `Guardian Today` | Existing product-surface title; must be centrally registered rather than independently authored. |
| `guardian.life_journal` | `navigation_compact` | 日誌 / 日记 / Journal / 記録 / 기록 / Tagebuch / Journal | Natural compact navigation while retaining the full canonical page title. |
| `guardian.reminder` | `website_feature_title` | Locale-specific equivalent of Care reminders | The care modifier describes scope; the base Reminder concept remains controlled. |
| `guardian.scanner` | `home_action_compact` | 掃描 / 扫描 / Scan / スキャン / 스캔 / Scan / Scanner | Compact action only. The research/full title remains Guardian Motion Scan terminology. |
| `guardian.privacy` | `legal_document_title` | Locale-specific Privacy Policy title | A legal-document title is intentionally fuller than a navigation label. |
| `guardian.brand.consumer_app` | `display_brand` | `毛孩一生` | Proper-name consumer brand required by the project contract; it is not a locale translation of Guardian OS. |

## Quality and release rules

- Canonical IDs remain BCP 47: `zh-TW`, `zh-CN`, `en-US`, `ja-JP`, `ko-KR`, `de-DE`, `fr-FR`.
- Unicode text must remain NFC-safe; dates, numbers, units, pluralization, and list formatting remain CLDR/Intl presentation concerns rather than embedded terminology.
- Native naturalness takes precedence over literal word-for-word equivalence.
- Veterinary and care wording must describe recording, observation, communication, and support without implying diagnosis or treatment.
- Context variants require registry entries; products and repositories cannot create private alternatives.
- Final lock requires HQ row-by-row approval plus native-language release review for Japanese, Korean, German, and French.

## Preview evidence contract

The accompanying 393px previews are runtime-only terminology fixtures based on the current Guardian UI. They do not modify dictionaries or feature state. Scanner stays `RESEARCH ONLY`; Lost Alert stays `PLANNED`; Translation remains `NOT CONFIGURED`.
