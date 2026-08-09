# Guardian App Weather Context v1 Report

Status: implementation validated; production weather provider decision required.

## 1. Base SHA

`db06235979652b3f83b1dd02b1dc14a1d97c3909`

## 2. Branch and worktree

- Branch: `codex/guardian-app-weather-context-v1`
- Worktree: `C:\Users\user\OneDrive\文件\毛孩生活專案\work\guardian-app-weather-context-v1`
- Baseline worktree was not modified.

## 3. Files changed

- App integration: `src/App.tsx`, `src/components/CareHomeView.tsx`, `src/MemoriesPage.tsx`, `src/App.css`
- Canonical data and persistence: `src/domain.ts`, `src/device-store.ts`
- Four-language dictionaries: `src/i18n/zh-TW.ts`, `src/i18n/en.ts`, `src/i18n/ja.ts`, `src/i18n/ko.ts`
- Weather module: `src/weather/*`
- Tests: Weather, environment presentation, i18n, device-store, and existing Home tests
- This report

## 4. Provider architecture

Weather is isolated behind `WeatherProviderAdapter`. The adapter receives transient coordinates only for a user-initiated current-location request. It returns a locale-neutral location reference, localized label candidates, canonical weather condition code, Celsius temperature, nullable humidity, observation time, and source identifier.

The browser location port uses one-shot `getCurrentPosition`. It does not call `watchPosition`, start background tracking, or return coordinates to persistence code. A deterministic local adapter exists only for tests. Production defaults to a neutral unavailable adapter until Guardian HQ approves a provider and its commercial terms.

## 5. Provider decision and status

Open-Meteo was assessed as a candidate, not enabled:

- Coverage: global model coverage; current temperature, relative humidity, and weather code are available.
- Localization: its geocoding endpoint accepts a language and returns localized place names when available.
- Terms and attribution: weather data is CC BY 4.0 and requires attribution. The free endpoint is non-commercial only.
- API key: commercial access uses a customer endpoint and API key. A public PWA cannot keep that key secret; a server-side proxy or an explicitly approved public-client arrangement is required.
- Privacy: provider terms state server logs can contain coordinates and are retained for a limited period. This requires an explicit privacy and vendor decision before production use.
- Browser/PWA: HTTPS is required for browser geolocation. Network and provider CORS availability remain runtime dependencies.
- Cost: commercial subscription and request volume must be approved by Guardian HQ; no purchase or account creation was authorized.

References: [Open-Meteo forecast documentation](https://open-meteo.com/en/docs), [geocoding documentation](https://open-meteo.com/en/docs/geocoding-api), [terms](https://open-meteo.com/en/terms), [pricing](https://open-meteo.com/en/pricing), [licence](https://open-meteo.com/en/license), and [MDN getCurrentPosition](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition).

Decision: `PROVIDER INTEGRATION BLOCKED` pending Guardian HQ commercial, attribution, privacy, key-management, and backend-boundary approval.

## 6. Current-location behavior

The Home card provides a localized Current Location action. Permission success calls the one-shot location port and then the configured adapter. Permission denial returns a neutral state and leaves manual selection usable. Returning from a manual location calls the current-location path again.

## 7. Manual-location behavior

The adapter contract supports localized location search and manual weather retrieval. The last successfully resolved manual location stores only its provider-neutral reference and labels in protected local storage. Storage failure does not block the App. No coordinates are stored with the preference.

## 8. Privacy behavior

- No precise GPS in Life Journal, backups, or manual-location preference.
- Snapshot validation rejects `latitude`, `longitude`, and `coordinates` fields.
- No background tracking and no location history.
- No pet data, health data, journal notes, or identifiers are sent through the weather adapter.

## 9. Home UI

The existing Home composition is preserved. A compact environment card shows Location, Weather, Temperature, and Humidity with current/manual controls. It uses existing color, typography, spacing, and icon dependencies; it does not create a weather dashboard or alter Website V2.

## 10. Humidity handling

Humidity is `number | null`. Missing humidity renders the localized unavailable value. `UNKNOWN` never becomes zero and no synthetic value is generated.

## 11. Life Journal schema

`MemoryEntry` receives an optional `environmentSnapshot` containing:

- `availability`
- `capturedAt`
- `locationRef`
- `locationLabel` and optional localized label cache
- `locationSource`
- `weatherConditionCode`
- `temperatureCelsius`
- `relativeHumidityPercent`
- `weatherObservedAt`
- `weatherSource`

All technical values remain canonical. Display translations and Fahrenheit conversion occur only at render time.

## 12. Backward compatibility

The field is optional. Old journal records and old backups load without migration or backfill. IndexedDB remains version 5. Malformed imported snapshots are rejected before storage replacement; restore rollback behavior is preserved.

## 13. Snapshot immutability

The snapshot is created as a new value when the journal entry is saved. Later weather refreshes or language changes do not mutate it. Existing records without a snapshot are never populated with current weather.

## 14. Four-language parity

The authoritative App locales remain exactly `zh-TW`, `en-US`, `ja-JP`, and `ko-KR`. Each dictionary preserves the 911-key baseline and adds the same 36 direct Weather keys, for 947 keys per locale. Weather conditions map from canonical codes through i18n. English presents Fahrenheit; the other three locales present Celsius.

## 15. Offline behavior

Stored snapshots render from local canonical data and localized dictionaries without a network request. Weather failure does not block startup, existing journal access, or creation of a new journal entry with `availability: UNKNOWN`.

## 16. Data-safety tests

Validated old records, new save/load, update, delete, backup/restore, malformed snapshot rejection, rollback preservation, weather-unavailable journal creation, nullable humidity, and precise-coordinate rejection.

## 17. Full regression

- Full Vitest suite: 28 files, 168 tests passed.
- Targeted Public Website suite: 7 passed.
- Existing Home suite: 4 passed.
- Existing visual Playwright runner was not used during implementation because it overwrites tracked baseline screenshots and its README with a hard-coded old commit. This is reported as an infrastructure/evidence-isolation limitation, not a PASS.

## 18. Build, lint, and typecheck

- Lint: pass.
- TypeScript project build: pass.
- Production build: pass.
- Existing large Vite chunk warning remains non-blocking performance debt; no optimization was attempted.

## 19. Secret scan

No provider key, token, secret, `.env` value, precise coordinate fixture outside tests, or absolute machine path is included in runtime source. Final staged-content scan is performed before commit.

## 20. Remaining blockers

Guardian HQ must approve the production weather provider, commercial plan, attribution placement, coordinate-processing privacy terms, and secure API-key boundary. Until then the production adapter intentionally reports unavailable; the contract, UI, persistence, localization, and local deterministic tests are complete.

Final verdict: `WEATHER PROVIDER DECISION REQUIRED`
