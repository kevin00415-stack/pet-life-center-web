-- ROLLBACK PROPOSAL — rehearse on a COPY of PROVIDER_DB first. Two levels:
-- LEVEL 1 (instant, data-preserving, preferred): make nothing public, keep columns.
UPDATE providers SET publication_status='unpublished', publication_changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE publication_status='published';
-- then redeploy the previous code (it ignores the new columns). Public self-registered results disappear on the next request (responses are Cache-Control: no-store).
-- LEVEL 2 (remove schema; only after Level 1 and a backup export): drop guards, indexes, then columns.
DROP TRIGGER IF EXISTS providers_publish_guard;
DROP TRIGGER IF EXISTS providers_coordinate_guard;
DROP INDEX IF EXISTS providers_public_read;
DROP INDEX IF EXISTS providers_dedupe_key;
-- SQLite refuses DROP COLUMN for columns with CHECK/REFERENCES in some versions; if it does, rebuild the table
-- (CREATE providers_new from 0001 schema; INSERT … SELECT original columns; DROP providers; RENAME) inside one D1 batch.
ALTER TABLE providers DROP COLUMN dedupe_key;
ALTER TABLE providers DROP COLUMN duplicate_of;
ALTER TABLE providers DROP COLUMN dedupe_status;
ALTER TABLE providers DROP COLUMN coordinate_confirmed_at;
ALTER TABLE providers DROP COLUMN coordinate_source;
ALTER TABLE providers DROP COLUMN publication_changed_at;
ALTER TABLE providers DROP COLUMN publication_status;
ALTER TABLE providers DROP COLUMN origin;
