# Guardian Translation Architecture Gate v1

Status: `PROVIDER-NEUTRAL FOUNDATION IMPLEMENTED — RUNTIME UNAVAILABLE`

## Canonical boundary

Translation lives under `src/platform/translation/`. It is separate from `src/i18n/`, which remains Guardian UI localization.

The implemented boundary includes provider-neutral request/result models, provider interface, cache key model, service behavior and an unavailable provider. It preserves:

- immutable `originalText` and separate `originalLanguage`;
- target locale, provider and translated timestamp provenance;
- original text on failure;
- rejection of a provider result that attempts to mutate the original;
- no plaintext source text in cache identity.

## Runtime and preview

No provider is configured and no external text request exists. Runtime status is exactly `UNAVAILABLE / NOT CONFIGURED`.

The 393px preview is development-only and visibly labelled `STATIC UI FIXTURE · NO PROVIDER · NO TEXT SENT`. It demonstrates original, translated-fixture, translating and unavailable states without claiming a successful provider call.

## Provider approval still required

Before a provider adapter can be added, HQ must approve data scope, retention/training terms, cross-border processing, locale quality, pricing, quotas, SDK licensing, deletion/auditability and an exit strategy. Health, medical, pet-private and user-private data remain prohibited from external translation unless separately approved.

Selection of a provider is not required to review or preserve the realtime backend implementation, but it is mandatory before runtime translation can be enabled.
