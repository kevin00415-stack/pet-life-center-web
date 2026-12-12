-- PROPOSAL ONLY — NOT in migrations/, NOT applied anywhere. Target: PROVIDER_DB (separate from SITE_ADS_DB).
-- Additive and idempotent-by-review: every column is nullable or has a default; no existing row changes meaning.
-- Existing rows: publication_status='unpublished' => invisible to the new public path; nothing is published by migration.
ALTER TABLE providers ADD COLUMN origin TEXT NOT NULL DEFAULT 'claimed-gov' CHECK(origin IN ('claimed-gov','self-registered'));
ALTER TABLE providers ADD COLUMN publication_status TEXT NOT NULL DEFAULT 'unpublished' CHECK(publication_status IN ('unpublished','published','withdrawn','suspended'));
ALTER TABLE providers ADD COLUMN publication_changed_at TEXT;
ALTER TABLE providers ADD COLUMN coordinate_source TEXT CHECK(coordinate_source IS NULL OR coordinate_source IN ('government','merchant-confirmed','approved-geocoder'));
ALTER TABLE providers ADD COLUMN coordinate_confirmed_at TEXT;
ALTER TABLE providers ADD COLUMN dedupe_status TEXT NOT NULL DEFAULT 'unchecked' CHECK(dedupe_status IN ('unchecked','clear','linked','needs_review'));
ALTER TABLE providers ADD COLUMN duplicate_of TEXT REFERENCES providers(id);
ALTER TABLE providers ADD COLUMN dedupe_key TEXT; -- hash of normalised phone + address (see plan §5); never shown publicly
CREATE INDEX providers_public_read ON providers(country_code, category, publication_status);
CREATE INDEX providers_dedupe_key ON providers(dedupe_key);
-- Integrity (enforced in service code AND by triggers so a direct SQL write cannot bypass it):
CREATE TRIGGER providers_publish_guard BEFORE UPDATE OF publication_status ON providers
WHEN NEW.publication_status='published' AND NOT (NEW.verification_status='verified' AND NEW.claim_status='verified' AND NEW.dedupe_status IN ('clear','linked') AND NEW.name_owned IS NOT NULL AND NEW.address_owned IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'publish_requires_verified_claim_and_dedupe'); END;
CREATE TRIGGER providers_coordinate_guard BEFORE UPDATE OF latitude, longitude, coordinate_source ON providers
WHEN NEW.latitude IS NOT NULL AND (NEW.coordinate_source IS NULL OR NEW.longitude IS NULL OR NEW.latitude NOT BETWEEN 21.5 AND 26.6 OR NEW.longitude NOT BETWEEN 118.0 AND 123.0)
BEGIN SELECT RAISE(ABORT,'coordinate_requires_source_and_taiwan_bounds'); END;
-- Audit reuses provider_verifications (action in 'publish','withdraw','suspend','coordinate_confirm','dedupe_link'; source_kind 'official'|'owner').
