-- PROPOSAL v2 (V1.3.3 safety rewrite) — NOT in migrations/, NOT applied to any D1. Verified only on an isolated in-memory SQLite
-- (src/public-site/provider-sql-proposal.test.ts). Target (after approval): PROVIDER_DB only; the separate ads database is never touched.
-- Prerequisite: code >= SAFE BASELINE (the fail-closed reader commit) must be deployed BEFORE this runs and stay deployed after any rollback.
-- All new columns are nullable or defaulted; existing rows become publication_status='unpublished' => nothing becomes public by migrating.

ALTER TABLE providers ADD COLUMN origin TEXT NOT NULL DEFAULT 'claimed-gov' CHECK(origin IN ('claimed-gov','self-registered'));
ALTER TABLE providers ADD COLUMN publication_status TEXT NOT NULL DEFAULT 'unpublished' CHECK(publication_status IN ('unpublished','published','withdrawn','suspended'));
ALTER TABLE providers ADD COLUMN publication_changed_at TEXT;
ALTER TABLE providers ADD COLUMN coordinate_source TEXT CHECK(coordinate_source IS NULL OR coordinate_source IN ('government','merchant-confirmed','approved-geocoder'));
ALTER TABLE providers ADD COLUMN coordinate_confirmed_at TEXT;
ALTER TABLE providers ADD COLUMN dedupe_status TEXT NOT NULL DEFAULT 'unchecked' CHECK(dedupe_status IN ('unchecked','clear','linked','needs_review'));
ALTER TABLE providers ADD COLUMN duplicate_of TEXT;           -- INTERNAL providers.id only (checked by trigger). Government ids live in provider_gov_links.
ALTER TABLE providers ADD COLUMN dedupe_key_strong TEXT;     -- sha256(normalised phone | FULL normalised address incl. floor/room); never public
ALTER TABLE providers ADD COLUMN dedupe_key_street TEXT;     -- address WITHOUT floor/room; only ever used to FLAG for review, never to merge or hide

-- Government/dataset ids are kept apart from internal ids (no wrong foreign key, no id collision).
CREATE TABLE provider_gov_links (
 id TEXT PRIMARY KEY,
 provider_id TEXT NOT NULL REFERENCES providers(id),
 gov_source TEXT NOT NULL CHECK(length(gov_source) BETWEEN 1 AND 64 AND gov_source<>'google_place_id'),
 gov_source_id TEXT NOT NULL CHECK(length(trim(gov_source_id,' '||char(9,10,11,12,13,160,12288)))>0 AND length(gov_source_id)<=200),
 link_status TEXT NOT NULL DEFAULT 'proposed' CHECK(link_status IN ('proposed','confirmed')),
 confirmed_by TEXT, confirmed_at TEXT, created_at TEXT NOT NULL,
 UNIQUE(gov_source,gov_source_id),
 CHECK((link_status='confirmed')=(confirmed_by IS NOT NULL AND confirmed_at IS NOT NULL))
);
CREATE INDEX provider_gov_links_provider ON provider_gov_links(provider_id);

CREATE INDEX providers_public_read ON providers(country_code,category,publication_status);
CREATE INDEX providers_dedupe_street ON providers(dedupe_key_street);
-- No two PUBLISHED rows may carry the same strong key (same phone + same full address incl. floor). Different floors/branches differ in the key.
CREATE UNIQUE INDEX providers_unique_public_key ON providers(dedupe_key_strong) WHERE publication_status='published' AND dedupe_key_strong IS NOT NULL;

-- NOTE: every trigger condition is wrapped in COALESCE(...,0): SQL three-valued logic would otherwise let a NULL slip through as "not violated".
-- ---------- write guards: INSERT, INSERT OR REPLACE and UPDATE all pass through these ----------
CREATE TRIGGER providers_ins_coordinates BEFORE INSERT ON providers WHEN NOT COALESCE(((NEW.latitude IS NULL AND NEW.longitude IS NULL AND NEW.coordinate_source IS NULL AND NEW.coordinate_confirmed_at IS NULL)
  OR (NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL AND typeof(NEW.latitude) IN ('real','integer') AND typeof(NEW.longitude) IN ('real','integer')
      AND NEW.latitude BETWEEN 21.5 AND 26.6 AND NEW.longitude BETWEEN 118.0 AND 123.0
      AND NEW.coordinate_source IN ('government','merchant-confirmed','approved-geocoder')
      AND ((NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.coordinate_confirmed_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.coordinate_confirmed_at)=substr(NEW.coordinate_confirmed_at,1,19) AND NEW.coordinate_confirmed_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))),0)
BEGIN SELECT RAISE(ABORT,'coordinate_invalid'); END;
CREATE TRIGGER providers_ins_publish BEFORE INSERT ON providers WHEN NEW.publication_status='published' AND NOT COALESCE((NEW.verification_status='verified' AND NEW.claim_status='verified' AND NEW.dedupe_status IN ('clear','linked') AND NEW.duplicate_of IS NULL
  AND NEW.dedupe_key_strong IS NOT NULL AND length(NEW.dedupe_key_strong)=64
  AND length(trim(NEW.name_owned,' '||char(9,10,11,12,13,160,12288)))>0 AND length(trim(NEW.address_owned,' '||char(9,10,11,12,13,160,12288)))>0
  AND ((NEW.verified_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.verified_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.verified_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.verified_at)=substr(NEW.verified_at,1,19) AND ((NEW.verification_expires_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.verification_expires_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.verification_expires_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.verification_expires_at)=substr(NEW.verification_expires_at,1,19)
  AND NEW.verified_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND NEW.verification_expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND NEW.verification_expires_at>NEW.verified_at
  AND ((NEW.latitude IS NULL AND NEW.longitude IS NULL AND NEW.coordinate_source IS NULL AND NEW.coordinate_confirmed_at IS NULL)
  OR (NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL AND typeof(NEW.latitude) IN ('real','integer') AND typeof(NEW.longitude) IN ('real','integer')
      AND NEW.latitude BETWEEN 21.5 AND 26.6 AND NEW.longitude BETWEEN 118.0 AND 123.0
      AND NEW.coordinate_source IN ('government','merchant-confirmed','approved-geocoder')
      AND ((NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.coordinate_confirmed_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.coordinate_confirmed_at)=substr(NEW.coordinate_confirmed_at,1,19) AND NEW.coordinate_confirmed_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')))),0)
BEGIN SELECT RAISE(ABORT,'publish_not_eligible'); END;
CREATE TRIGGER providers_ins_duplicate_ref BEFORE INSERT ON providers WHEN NEW.duplicate_of IS NOT NULL AND (NEW.duplicate_of=NEW.id OR NOT EXISTS(SELECT 1 FROM providers WHERE id=NEW.duplicate_of))
BEGIN SELECT RAISE(ABORT,'duplicate_of_must_be_another_internal_provider'); END;
CREATE TRIGGER providers_upd_coordinates BEFORE UPDATE OF latitude,longitude,coordinate_source,coordinate_confirmed_at ON providers WHEN NOT COALESCE(((NEW.latitude IS NULL AND NEW.longitude IS NULL AND NEW.coordinate_source IS NULL AND NEW.coordinate_confirmed_at IS NULL)
  OR (NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL AND typeof(NEW.latitude) IN ('real','integer') AND typeof(NEW.longitude) IN ('real','integer')
      AND NEW.latitude BETWEEN 21.5 AND 26.6 AND NEW.longitude BETWEEN 118.0 AND 123.0
      AND NEW.coordinate_source IN ('government','merchant-confirmed','approved-geocoder')
      AND ((NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.coordinate_confirmed_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.coordinate_confirmed_at)=substr(NEW.coordinate_confirmed_at,1,19) AND NEW.coordinate_confirmed_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))),0)
BEGIN SELECT RAISE(ABORT,'coordinate_invalid'); END;
CREATE TRIGGER providers_upd_duplicate_ref BEFORE UPDATE OF duplicate_of ON providers WHEN NEW.duplicate_of IS NOT NULL AND (NEW.duplicate_of=NEW.id OR NOT EXISTS(SELECT 1 FROM providers WHERE id=NEW.duplicate_of))
BEGIN SELECT RAISE(ABORT,'duplicate_of_must_be_another_internal_provider'); END;
-- transition INTO published requires full eligibility
CREATE TRIGGER providers_upd_publish BEFORE UPDATE ON providers WHEN NEW.publication_status='published' AND OLD.publication_status<>'published' AND NOT COALESCE((NEW.verification_status='verified' AND NEW.claim_status='verified' AND NEW.dedupe_status IN ('clear','linked') AND NEW.duplicate_of IS NULL
  AND NEW.dedupe_key_strong IS NOT NULL AND length(NEW.dedupe_key_strong)=64
  AND length(trim(NEW.name_owned,' '||char(9,10,11,12,13,160,12288)))>0 AND length(trim(NEW.address_owned,' '||char(9,10,11,12,13,160,12288)))>0
  AND ((NEW.verified_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.verified_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.verified_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.verified_at)=substr(NEW.verified_at,1,19) AND ((NEW.verification_expires_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.verification_expires_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.verification_expires_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.verification_expires_at)=substr(NEW.verification_expires_at,1,19)
  AND NEW.verified_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND NEW.verification_expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND NEW.verification_expires_at>NEW.verified_at
  AND ((NEW.latitude IS NULL AND NEW.longitude IS NULL AND NEW.coordinate_source IS NULL AND NEW.coordinate_confirmed_at IS NULL)
  OR (NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL AND typeof(NEW.latitude) IN ('real','integer') AND typeof(NEW.longitude) IN ('real','integer')
      AND NEW.latitude BETWEEN 21.5 AND 26.6 AND NEW.longitude BETWEEN 118.0 AND 123.0
      AND NEW.coordinate_source IN ('government','merchant-confirmed','approved-geocoder')
      AND ((NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.coordinate_confirmed_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.coordinate_confirmed_at)=substr(NEW.coordinate_confirmed_at,1,19) AND NEW.coordinate_confirmed_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')))),0)
BEGIN SELECT RAISE(ABORT,'publish_not_eligible'); END;
-- an already-published row may not be edited into blank/invalid content, bad coordinates or an unresolved duplicate
CREATE TRIGGER providers_upd_published_content BEFORE UPDATE ON providers WHEN NEW.publication_status='published' AND OLD.publication_status='published' AND NOT COALESCE((length(trim(NEW.name_owned,' '||char(9,10,11,12,13,160,12288)))>0 AND length(trim(NEW.address_owned,' '||char(9,10,11,12,13,160,12288)))>0 AND NEW.dedupe_status IN ('clear','linked') AND NEW.duplicate_of IS NULL AND NEW.dedupe_key_strong IS NOT NULL AND ((NEW.latitude IS NULL AND NEW.longitude IS NULL AND NEW.coordinate_source IS NULL AND NEW.coordinate_confirmed_at IS NULL)
  OR (NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL AND typeof(NEW.latitude) IN ('real','integer') AND typeof(NEW.longitude) IN ('real','integer')
      AND NEW.latitude BETWEEN 21.5 AND 26.6 AND NEW.longitude BETWEEN 118.0 AND 123.0
      AND NEW.coordinate_source IN ('government','merchant-confirmed','approved-geocoder')
      AND ((NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.coordinate_confirmed_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.coordinate_confirmed_at)=substr(NEW.coordinate_confirmed_at,1,19) AND NEW.coordinate_confirmed_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')))),0)
BEGIN SELECT RAISE(ABORT,'published_content_invalid'); END;
-- losing verification (e.g. owner edit resets it) automatically UNPUBLISHES; a reviewer must publish again after re-verifying
CREATE TRIGGER providers_auto_unpublish AFTER UPDATE OF verification_status,claim_status,verified_at,verification_expires_at ON providers
WHEN NEW.publication_status='published' AND NOT COALESCE((((NEW.verified_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.verified_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.verified_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.verified_at)=substr(NEW.verified_at,1,19) AND ((NEW.verification_expires_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (NEW.verification_expires_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(NEW.verification_expires_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',NEW.verification_expires_at)=substr(NEW.verification_expires_at,1,19) AND NEW.verification_status='verified' AND NEW.claim_status='verified' AND NEW.verification_expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND NEW.verified_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now')),0)
BEGIN UPDATE providers SET publication_status='unpublished',publication_changed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=NEW.id; END;

-- ---------- ONE read rule: search, detail page and map must SELECT from this view only ----------
-- Re-evaluated on every read (time-dependent expiry), exposes no contact/evidence/token/dedupe columns, masks unsourced coordinates.
CREATE VIEW public_providers AS
SELECT p.id,p.origin,p.country_code,p.admin_level_1,p.admin_level_2,p.city,p.district,p.postal_code,p.timezone,p.locale,p.category,
 p.name_owned,p.phone_owned,p.address_owned,p.website_owned,p.is_24h,p.emergency_status,p.emergency_available,p.emergency_rule,p.opening_hours_owned,p.temporary_closed,
 p.verified_at,p.verification_expires_at,p.version,p.updated_at,
 CASE WHEN ((p.latitude IS NULL AND p.longitude IS NULL AND p.coordinate_source IS NULL AND p.coordinate_confirmed_at IS NULL)
  OR (p.latitude IS NOT NULL AND p.longitude IS NOT NULL AND typeof(p.latitude) IN ('real','integer') AND typeof(p.longitude) IN ('real','integer')
      AND p.latitude BETWEEN 21.5 AND 26.6 AND p.longitude BETWEEN 118.0 AND 123.0
      AND p.coordinate_source IN ('government','merchant-confirmed','approved-geocoder')
      AND ((p.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (p.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(p.coordinate_confirmed_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',p.coordinate_confirmed_at)=substr(p.coordinate_confirmed_at,1,19) AND p.coordinate_confirmed_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))) AND p.latitude IS NOT NULL THEN p.latitude END AS latitude,
 CASE WHEN ((p.latitude IS NULL AND p.longitude IS NULL AND p.coordinate_source IS NULL AND p.coordinate_confirmed_at IS NULL)
  OR (p.latitude IS NOT NULL AND p.longitude IS NOT NULL AND typeof(p.latitude) IN ('real','integer') AND typeof(p.longitude) IN ('real','integer')
      AND p.latitude BETWEEN 21.5 AND 26.6 AND p.longitude BETWEEN 118.0 AND 123.0
      AND p.coordinate_source IN ('government','merchant-confirmed','approved-geocoder')
      AND ((p.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (p.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(p.coordinate_confirmed_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',p.coordinate_confirmed_at)=substr(p.coordinate_confirmed_at,1,19) AND p.coordinate_confirmed_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))) AND p.latitude IS NOT NULL THEN p.longitude END AS longitude,
 CASE WHEN ((p.latitude IS NULL AND p.longitude IS NULL AND p.coordinate_source IS NULL AND p.coordinate_confirmed_at IS NULL)
  OR (p.latitude IS NOT NULL AND p.longitude IS NOT NULL AND typeof(p.latitude) IN ('real','integer') AND typeof(p.longitude) IN ('real','integer')
      AND p.latitude BETWEEN 21.5 AND 26.6 AND p.longitude BETWEEN 118.0 AND 123.0
      AND p.coordinate_source IN ('government','merchant-confirmed','approved-geocoder')
      AND ((p.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (p.coordinate_confirmed_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(p.coordinate_confirmed_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',p.coordinate_confirmed_at)=substr(p.coordinate_confirmed_at,1,19) AND p.coordinate_confirmed_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now'))) AND p.latitude IS NOT NULL THEN p.coordinate_source END AS coordinate_source
FROM providers p
WHERE p.publication_status='published' AND p.verification_status='verified' AND p.claim_status='verified'
 AND p.dedupe_status IN ('clear','linked') AND p.duplicate_of IS NULL
 AND length(trim(p.name_owned,' '||char(9,10,11,12,13,160,12288)))>0 AND length(trim(p.address_owned,' '||char(9,10,11,12,13,160,12288)))>0
 AND ((p.verified_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (p.verified_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(p.verified_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',p.verified_at)=substr(p.verified_at,1,19) AND ((p.verification_expires_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]Z' OR (p.verification_expires_at) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]Z') AND julianday(p.verification_expires_at) IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%S',p.verification_expires_at)=substr(p.verification_expires_at,1,19)
 AND p.verified_at<=strftime('%Y-%m-%dT%H:%M:%fZ','now') AND p.verification_expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') AND p.verification_expires_at>p.verified_at;
-- Audit reuses provider_verifications (actions publish/withdraw/suspend/coordinate_confirm/dedupe_link; source_kind 'official'|'owner').
