# Guardian Language Foundation v1

This is an architecture-only contract. It does not enable a provider, API, LLM, messaging backend, speech service, live-caption service, or medical translation runtime.

Approved future capability identifiers:

- `GENERAL_TRANSLATION`
- `CLINICAL_TRANSLATION`
- `MESSAGE_TRANSLATION`
- `MEDICAL_RECORD_TRANSLATION`
- `SPEECH_TRANSLATION`
- `LIVE_CAPTION_TRANSLATION`

The code-level identifiers live in `src/i18n/translation-foundation.ts`. Any future implementation requires a separate authorization, provider/security review, explicit data classification, and tests proving that source content is preserved and traceable.

Clinical and medical translation must keep the original record immutable and separately identifiable from a translated presentation. Numbers, dose values, units, dates, authorship, and provenance must remain traceable. Translation must never be presented as diagnosis, treatment advice, emergency triage, or an authoritative replacement for the original medical record.

Legal state:

- Operator identity/contact/jurisdiction: `HQ_OPERATOR_INFO_REQUIRED`
- Every non-authoritative legal translation: `LEGAL_REVIEW_REQUIRED`

No company, operator, jurisdiction, launch market, or legal approval is inferred by seven-language support. In particular, `zh-CN` support does not state or imply a mainland China launch.
