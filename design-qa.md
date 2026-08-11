# Guardian OS Messages V1 — Design QA

Source visual truth: `C:\Users\user\AppData\Local\Temp\codex-clipboard-dc7e50e1-f7b3-484d-a42d-543dd116e090.png`
Implementation screenshot: `C:\Users\user\OneDrive\文件\毛孩生活專案\work\guardian-messages-v1\artifacts\messages-v1\chat-room-393.png`
Conversation-list screenshot: `C:\Users\user\OneDrive\文件\毛孩生活專案\work\guardian-messages-v1\artifacts\messages-v1\conversation-list-393.png`

## Comparison setup

- Source pixels: 393 × 892.
- Implementation pixels: 393 × 892.
- CSS viewport: 393 × 892.
- Device scale factor: 1.
- Locale: en-US.
- State: one local conversation, durable pending text, image reference and video reference; realtime transport unavailable.
- Browser evidence: Playwright against the production preview build.
- Primary interactions tested: create conversation, open/back, send text, attach image/video, reload persistence, delete-for-me, delete conversation, 390/393/430 overflow, 200% text and composer focus.
- Runtime check: no page errors or non-Google-Fonts failed requests. The sandbox blocks the pre-existing Google Fonts request and that warning remains documented.

## Full-view comparison evidence

The source and implementation were opened together at equal pixel dimensions. The implementation preserves the source's Guardian family: warm ivory canvas, white elevated controls, restrained green, rounded surfaces, soft shadows, avatar-led header, readable message bubbles and a prominent composer.

Intentional product-correct differences:

- The source's bottom app navigation is omitted because the approved requirement says a mobile chat room occupies the primary viewport as an independent Messages view.
- The source's demo/not-connected banner is replaced with an honest `Local only · realtime unavailable` status.
- The source's hardcoded incoming history is not copied. Runtime screenshots contain only messages created through the persistence flow.
- Real incoming, sent, delivered and read receipts are not fabricated while the server transport is unavailable.

## Focused-region evidence

- Header: Guardian icon-button dimensions, avatar, contact identity, offline status and More action remain readable and aligned.
- Thread: text, image and video references use distinct readable content blocks; media blobs are not embedded into Message records.
- Composer: photo, camera, video and file actions use Phosphor icons and Guardian Global Icon Button language; the multiline input and send action remain visible at 200% text.
- Conversation list: the source does not include a dedicated list state. The implemented list was evaluated against the written requirements and the separate 393px screenshot.

## Required fidelity surfaces

- Fonts and typography: Guardian's existing Noto/system stack, weights and hierarchy are retained. External Google Fonts is unavailable in the sandbox, so system fallback was visually verified.
- Spacing and layout rhythm: soft 16–24px radii, 44–48px touch targets, mobile safe-area padding and vertical rhythm match the Guardian direction.
- Colors and tokens: warm ivory, white surfaces, Guardian green and muted neutral text use existing or shared Guardian tokens.
- Image quality: a valid repository-owned WebP is rendered from a separate local Blob store with correct crop and no broken-image state.
- Copy and content: no demo claim, no server/realtime claim and no fake read receipt. Feature-local copy covers all seven current app locales.

## Findings

No actionable P0, P1 or P2 visual differences remain.

P3 follow-up: once a real realtime backend and approved participant identity source exist, capture an incoming-message/read-receipt state for an additional visual review.

## Comparison history

1. First implementation capture showed a broken image because the E2E fixture used arbitrary bytes with a PNG MIME type.
2. The fixture was replaced with a valid repository-owned WebP and the screenshot was recaptured.
3. Full-page capture produced 393 × 962 evidence because it included outer shell overflow; evidence capture was corrected to the exact 393 × 892 viewport.
4. Final equal-dimension comparison found no remaining P0/P1/P2 issue.

final result: passed
