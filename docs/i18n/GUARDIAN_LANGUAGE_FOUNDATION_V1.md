# Guardian Language Foundation v1

This is an architecture-only contract. It does not enable a provider, API, LLM, messaging backend, speech service, live-caption service, or medical translation runtime.

Approved future capability identifiers:

- `UI_LOCALIZATION`
- `CONTENT_TRANSLATION`
- `MESSAGE_TRANSLATION`
- `MEDICAL_RECORD_TRANSLATION`
- `SPEECH_TRANSLATION`
- `LIVE_CAPTION_TRANSLATION`

The code-level identifiers live in `src/i18n/translation-foundation.ts`. They are capability labels only. They do not select a provider or authorize runtime processing. Any future implementation requires a separate authorization, provider/security review, explicit data classification, and tests proving that source content is preserved and traceable.

## Trust contracts

General translation uses the `GENERAL_TRANSLATION` trust level. A future record must retain `originalText`, `sourceLanguage`, `targetLanguage`, `translatedText`, provider/version provenance, and an always-available original.

Clinical translation uses the `CLINICAL_TRANSLATION` trust level and three separately identifiable views:

1. `ORIGINAL` — immutable source text and source language.
2. `STRUCTURED` — preserved numbers, decimals, units, doses, frequencies, dates, and identifiers.
3. `TRANSLATED_VIEW` — a non-authoritative translated presentation with target language and provenance.

Clinical and medical translation must keep the original record immutable and separately identifiable from a translated presentation. Numbers, dose values, units, dates, authorship, and provenance must remain traceable. Translation must never be presented as diagnosis, treatment advice, emergency triage, or an authoritative replacement for the original medical record.

Future compatibility is architecture-only for veterinary passports, cross-border medical records, buyer/seller messages, merchant language selection, GPS partners, international veterinary discussion, speech translation, and live captions. None of these integrations or product surfaces is enabled by this document.

Legal state:

- Registration: `REGISTRATION_PENDING`
- Operator identity/contact/jurisdiction: `HQ_OPERATOR_INFO_REQUIRED`
- Every non-authoritative legal translation: `LEGAL_REVIEW_REQUIRED`

No company, operator, jurisdiction, launch market, or legal approval is inferred by seven-language support. In particular, `zh-CN` support does not state or imply a mainland China launch.
