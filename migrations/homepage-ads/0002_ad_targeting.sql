-- Local proposal only. Apply to the isolated Preview ads DB after explicit approval.
-- Existing rows retain worldwide targeting. No new table or Merchant/Search changes.
ALTER TABLE homepage_ads ADD COLUMN target_country TEXT NOT NULL DEFAULT ''
  CHECK(target_country IN ('','TW','JP','SG','US','MY'));
ALTER TABLE homepage_ads ADD COLUMN target_city TEXT NOT NULL DEFAULT ''
  CHECK(length(target_city)<=100 AND (target_city='' OR target_country<>''));
