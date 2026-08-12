# Guardian Global Language Canon v1

Status: `BATCH A IMPLEMENTED — AWAITING HQ IMPLEMENTATION REVIEW`

Guardian-owned product language is deterministic, version-controlled, and unavailable to runtime Translation Providers. The locked V1 locale set is `zh-TW`, `zh-CN`, `en-US`, `ja-JP`, `ko-KR`, `de-DE`, and `fr-FR`.

## Version contract

- Language Canon: `1.0.0`
- Terminology: `1.1.0`
- Hash algorithm: `SHA-256`
- Canon hash: `2d641be01648492d83a06c00f0fe5f21f4d4527e7ca7abf637961e2adc578e1b`
- Deterministic input: Canon version, terminology version, locale set, namespace registration, approved mappings, concept/native-review metadata, context exceptions, and prohibited terminology.

Runtime dictionaries remain independently buildable snapshots, but their locale identity and terminology governance come from this Canon. Website runtime independence does not grant terminology independence.

## Namespaces

`core`, `app`, `website`, `messages`, `auth`, `health`, `scanner`, `tracking`, `lost-alert`, and `professional-workspaces`.

Website V2 currently consumes the seven-locale architecture contract only. It must bind its future copy snapshot to this Canon before claiming a completed seven-language runtime.

## Batch A lock

The approved concepts are Health, Reminder, Life Journal, Messages, Privacy, Terms, Today, Scanner, Lost Alert, platform brand `Guardian OS`, and consumer APP brand `毛孩一生`.

- Marked ja-JP, ko-KR, de-DE, and fr-FR candidates are stored with `nativeReviewStatus = pending`; none is represented as native-verified.
- Korean Life Journal `신문` is permanently prohibited.
- Today localized navigation and invariant `Guardian Today` page-title variants are registered exceptions.
- Privacy navigation and legal-document titles remain separate contexts.
- Scanner remains observation-only and `RESEARCH_ONLY`.
- Lost Alert remains `PLANNED`.

## Translation boundary

Translation requests are classified as `USER_CONTENT`, `PRODUCT_LANGUAGE`, or `SYSTEM_INTERNAL`. Only `USER_CONTENT` may reach cache/provider execution. The other classifications fail closed before either boundary. Provider state remains `NOT CONFIGURED`.

## Change lifecycle

Proposal → terminology review → seven-locale review → context-exception review → tests → HQ Preview → HQ approval → Canon version bump → hash update → Git preservation.

No provider, AI process, build task, Website repository, professional workspace, or page-local dictionary may silently rewrite approved Guardian product language.
