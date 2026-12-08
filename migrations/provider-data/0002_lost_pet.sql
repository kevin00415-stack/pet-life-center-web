CREATE TABLE lost_pet_cases (
 id TEXT PRIMARY KEY, owner_token_hash TEXT NOT NULL, public_payload TEXT,
 pending_payload TEXT, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','rejected','resolved')),
 country_code TEXT NOT NULL CHECK(length(country_code)=2), event_id TEXT, version INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, reviewed_at TEXT
);
CREATE INDEX lost_pet_country_status ON lost_pet_cases(country_code,status,updated_at);
CREATE TABLE lost_pet_sightings (
 id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES lost_pet_cases(id),
 sighting_payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
 created_at TEXT NOT NULL, reviewed_at TEXT
);
CREATE TABLE lost_pet_audit (
 id TEXT PRIMARY KEY, case_id TEXT NOT NULL REFERENCES lost_pet_cases(id), actor TEXT NOT NULL,
 action TEXT NOT NULL, evidence TEXT NOT NULL, created_at TEXT NOT NULL
);
