# GUARDIAN HIDDEN FEATURE DECISION V1

Status: final A1-B product-boundary decision

Decision rule: existing source is not sufficient evidence for production activation.

| Feature | Decision | Evidence | Product effect |
|---|---|---|---|
| Community | `REMOVE_FROM_V1_SCOPE` | The current module is mock UI/data/service; public social behavior is outside Guardian V1/P0. | Source remains preserved. No route, navigation, or user entry. |
| Senior | `KEEP_HIDDEN` | UI/tests exist, but its separate `maohai-senior-care-*` local storage is not integrated with the canonical device store and backup contract. | No production route or entry until persistence, backup, isolation, and release acceptance are complete. |
| Relaxation | `KEEP_HIDDEN` | Player/media/timer source and tests exist, but the surface is not fully wired to the seven-language production presentation contract and shares audio coordination risk with reminders. | No production route or entry. Existing source/tests stay intact. |
| Visual Comparison | `KEEP_HIDDEN` | UI/service/tests exist, but persistence is split across localStorage and IndexedDB, is outside canonical backup/timeline behavior, and can be confused with the research-only Scanner. | No production route or entry; no Scanner or motion-engine connection. |

## Explicit non-activation checks

- None of the four features is imported by the production router or bottom navigation.
- The Scanner future card is `aria-disabled` information, not a button or link.
- The Tracking future card is `aria-disabled` information, not a button or link.
- No fake result page, EfficientDet anatomical interpretation, RTMPose, skeleton research, or Marketplace control is introduced.

## Re-entry gates

Any later `ENABLE_NOW` proposal requires an approved product scope, seven-language UI, canonical storage/backup behavior, privacy and isolation checks, route/back-navigation tests, 390px evidence, and a full release validation pass.
