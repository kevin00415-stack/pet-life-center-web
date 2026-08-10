# GUARDIAN APP INFORMATION ARCHITECTURE V1

Status: A1-B implementation candidate

Baseline: `d73978dec35f2a1ebf4b4e20e3089cbe93cf6343`

Final RC `3425eb0fdacb3484c13cd30832821a18d6e5c902` is unchanged.

## First-level App navigation

| Order | Primary destination | Route | Existing capabilities surfaced |
|---:|---|---|---|
| 1 | Today / 今日 | `#/` | Today dashboard, pet switching, reminder summary, medication, feeding, Quick Add |
| 2 | Life / 生活 | `#/life` | Life Journal, memories, photos, videos, calendar, unified timeline |
| 3 | Health / 健康 | `#/health` | growth/weight, health timeline, vet visit, vet PDF, weather/environment |
| 4 | Guardian / 守護 | `#/guardian` | Guardian Event Center, emergency recording; disabled future information for Scanner and Tracking |
| 5 | More / 更多 | `#/more` | settings, language, theme, backup/restore, public Website, Privacy, Terms |

The five destinations are always shown in the App bottom navigation. Secondary screens keep the owning primary destination highlighted and return to that owner. No developer/debug route is needed.

## Secondary route ownership

| Route | Owner | Back destination |
|---|---|---|
| `#/memories` | Life | `#/life` |
| `#/calendar` | Life | `#/life` |
| `#/life-timeline` | Life | `#/life` |
| `#/health-timeline` | Health | `#/health` |
| `#/event` | Guardian | `#/guardian` |
| `#/settings` | More | `#/more` |

## Safety boundaries

- Guardian Motion Scanner remains `RESEARCH_ONLY`. Its Guardian card is informational, disabled, and has no route, active control, engine wiring, result screen, or availability claim.
- Lost Pet, BLE, GPS, Tracking, and Tracking Partner remain `PLANNED`. Their combined Guardian card is informational and disabled.
- Community is removed from Guardian V1 product scope. Senior, Relaxation, and Visual Comparison remain hidden.
- No Marketplace, Authentication, AI Center, Figma redesign, Scanner integration, Tracking integration, or Folder Phase 2 work is included.

## Before / After

| Measure | Before A1-B | After A1-B |
|---|---:|---:|
| Census capabilities classified `VERIFIED_LIVE` | 18 | 18 |
| User-reachable `VERIFIED_LIVE` capabilities | 18, dispersed across four tabs/home actions | 18, classified under five stable primary destinations |
| Hidden product modules reviewed | 4 | 4; none enabled |
| Census capabilities without a production product route | 15 | 15; research/planned/hidden states made explicit |
| Dead controls introduced by this sprint | 0 | 0 |
| Primary navigation destinations | 4 | 5 |

The improvement is discoverability and route ownership, not an increase in product scope.

## Mobile acceptance

The required evidence is generated at exactly 390 × 844 for Today, Life, Health, Guardian, and More. The visual gate checks horizontal overflow and clipped interactive text. Final paths and validation results are recorded with the sprint report/commit evidence.
