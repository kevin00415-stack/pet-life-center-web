-- Stores rate-limit counters only. No Google content, raw IPs or search text.
CREATE TABLE IF NOT EXISTS request_limits (
  key TEXT NOT NULL,
  window INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (key, window)
);
-- Google Place IDs are exempt from Places content caching restrictions.
-- category is our requested search category, not a stored Google field.
CREATE TABLE IF NOT EXISTS admitted_places (
  place_id TEXT NOT NULL,
  category TEXT NOT NULL,
  PRIMARY KEY (place_id, category)
);
-- Monthly Google Places request counter (calendar month, America/Los_Angeles). Cap/warn enforced in _quota.ts.
CREATE TABLE IF NOT EXISTS google_api_usage (
  month TEXT PRIMARY KEY,
  count INTEGER NOT NULL CHECK (count >= 0)
);
