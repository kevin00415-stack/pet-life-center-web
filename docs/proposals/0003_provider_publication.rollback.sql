-- ROLLBACK PROPOSAL v3 — never executed against D1; rehearsed on an isolated SQLite copy by the test suite.
-- SAFE BASELINE RULE: the code that is running must always be >= the fail-closed reader commit (provider-data/public-read.ts).
-- It treats a database WITHOUT the publication columns as "nothing is public", so rolling the schema back is safe ONLY with that code.
-- NEVER redeploy any commit at or before 96b1d192 (or any code whose reader filters with verification_status<>'rejected'):
-- that code would publish unverified merchants again, with or without this migration.

-- LEVEL 1 — instant, data-preserving, preferred. Hides every self-registered merchant; keeps all data and columns.
UPDATE providers SET publication_status='unpublished', publication_changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE publication_status='published';

-- LEVEL 2 — remove the schema (only after Level 1, a backup export, and with code >= safe baseline deployed).
DROP VIEW IF EXISTS public_providers;
DROP TRIGGER IF EXISTS providers_ins_replace_dedupe_keys;
DROP TRIGGER IF EXISTS provider_claims_upd_token;
DROP TRIGGER IF EXISTS provider_claims_ins_token;
DROP TRIGGER IF EXISTS providers_dedupe_recheck;
DROP TRIGGER IF EXISTS providers_identity_change_unpublish;
DROP TRIGGER IF EXISTS providers_auto_unpublish;
DROP TRIGGER IF EXISTS providers_upd_published_dedupe_keys;
DROP TRIGGER IF EXISTS providers_upd_published_content;
DROP TRIGGER IF EXISTS providers_upd_publish;
DROP TRIGGER IF EXISTS providers_upd_duplicate_ref;
DROP TRIGGER IF EXISTS providers_upd_coordinates;
DROP TRIGGER IF EXISTS providers_ins_duplicate_ref;
DROP TRIGGER IF EXISTS providers_ins_publish;
DROP TRIGGER IF EXISTS providers_ins_coordinates;
DROP INDEX IF EXISTS providers_unique_public_key;
DROP INDEX IF EXISTS providers_dedupe_street;
DROP INDEX IF EXISTS providers_public_read;
DROP TABLE IF EXISTS provider_gov_links;
ALTER TABLE providers DROP COLUMN dedupe_key_street;
ALTER TABLE providers DROP COLUMN dedupe_key_strong;
ALTER TABLE providers DROP COLUMN duplicate_of;
ALTER TABLE providers DROP COLUMN dedupe_status;
ALTER TABLE providers DROP COLUMN coordinate_confirmed_at;
ALTER TABLE providers DROP COLUMN coordinate_source;
ALTER TABLE providers DROP COLUMN publication_changed_at;
ALTER TABLE providers DROP COLUMN publication_status;
ALTER TABLE providers DROP COLUMN origin;
