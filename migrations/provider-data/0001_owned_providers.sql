-- Owned data only. Google content is never copied into these fields.
PRAGMA foreign_keys = ON;
CREATE TABLE providers (
 id TEXT PRIMARY KEY, country_code TEXT NOT NULL CHECK(length(country_code)=2),
 admin_level_1 TEXT, admin_level_2 TEXT, city TEXT, district TEXT, postal_code TEXT,
 latitude REAL CHECK(latitude BETWEEN -90 AND 90), longitude REAL CHECK(longitude BETWEEN -180 AND 180),
 timezone TEXT NOT NULL, locale TEXT NOT NULL, category TEXT NOT NULL,
 name_owned TEXT, phone_owned TEXT, address_owned TEXT, website_owned TEXT,
 is_24h INTEGER CHECK(is_24h IN (0,1)), emergency_status TEXT NOT NULL DEFAULT 'unknown' CHECK(emergency_status IN ('unknown','available','unavailable','conditional')),
 emergency_available INTEGER CHECK(emergency_available IN (0,1)), emergency_rule TEXT,
 opening_hours_owned TEXT, temporary_closed INTEGER NOT NULL DEFAULT 0 CHECK(temporary_closed IN (0,1)),
 verified_at TEXT, verification_expires_at TEXT,
 claim_status TEXT NOT NULL DEFAULT 'unclaimed' CHECK(claim_status IN ('unclaimed','pending','verified','rejected')),
 verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK(verification_status IN ('unverified','verified','rejected')),
 event_id TEXT, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX providers_country_category ON providers(country_code,category,verification_status);
CREATE TABLE provider_source_refs (
 id TEXT PRIMARY KEY, provider_id TEXT NOT NULL REFERENCES providers(id), source TEXT NOT NULL,
 source_id TEXT NOT NULL, source_url TEXT, first_seen TEXT NOT NULL, last_seen TEXT NOT NULL,
 UNIQUE(source,source_id)
);
CREATE TABLE provider_claims (
 id TEXT PRIMARY KEY, provider_id TEXT NOT NULL REFERENCES providers(id),
 contact_name TEXT NOT NULL, contact_email TEXT, contact_phone TEXT, official_url TEXT,
 proposed_fields TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','verified','rejected')),
 event_id TEXT, owner_token_hash TEXT, token_expires_at TEXT, reviewed_at TEXT, reviewer_id TEXT,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX provider_verified_claim ON provider_claims(provider_id) WHERE status='verified';
CREATE TABLE provider_reports (
 id TEXT PRIMARY KEY, provider_id TEXT NOT NULL REFERENCES providers(id),
 reason TEXT NOT NULL CHECK(reason IN ('not_24h','no_night_emergency','phone','address','closed','temporary_closed','other')),
 details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
 event_id TEXT, reviewed_at TEXT, reviewer_id TEXT, created_at TEXT NOT NULL
);
CREATE TABLE provider_verifications (
 id TEXT PRIMARY KEY, provider_id TEXT NOT NULL REFERENCES providers(id), actor_id TEXT NOT NULL,
 action TEXT NOT NULL, source_kind TEXT NOT NULL CHECK(source_kind IN ('owner','official','report_review')),
 evidence TEXT NOT NULL, before_json TEXT, after_json TEXT, created_at TEXT NOT NULL
);
CREATE TABLE provider_hours (
 id TEXT PRIMARY KEY, provider_id TEXT NOT NULL REFERENCES providers(id),
 day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
 opens_minute INTEGER NOT NULL CHECK(opens_minute BETWEEN 0 AND 1439),
 closes_minute INTEGER NOT NULL CHECK(closes_minute BETWEEN 1 AND 1440),
 CHECK(closes_minute>opens_minute), UNIQUE(provider_id,day_of_week,opens_minute,closes_minute)
);
CREATE TABLE public_submission_limits (
 key TEXT NOT NULL, window INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY(key,window)
);
