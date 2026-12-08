-- MERCHANT_DB only. UTC Unix seconds; apply with D1 migration ledger, never PLACES_GUARD.
CREATE TABLE merchant_accounts (
 id TEXT PRIMARY KEY, auth_user_id TEXT UNIQUE, email TEXT NOT NULL COLLATE NOCASE UNIQUE,
 phone TEXT, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','under_review','approved','rejected','suspended')),
 role TEXT NOT NULL DEFAULT 'merchant' CHECK(role IN ('merchant','admin')), last_login_at INTEGER, created_at INTEGER NOT NULL DEFAULT (unixepoch()), updated_at INTEGER NOT NULL DEFAULT (unixepoch()), version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE TABLE merchants (
 id TEXT PRIMARY KEY, owner_account_id TEXT NOT NULL REFERENCES merchant_accounts(id),
 legal_name TEXT NOT NULL, display_name TEXT NOT NULL, business_type TEXT NOT NULL,
 tax_id TEXT, company_no TEXT, description TEXT, logo_url TEXT, cover_url TEXT, website_url TEXT, line_url TEXT,
 country_code TEXT NOT NULL CHECK(length(country_code)=2 AND country_code=upper(country_code)),
 admin1 TEXT, admin2 TEXT, locality TEXT, address TEXT, postal_code TEXT,
 latitude REAL CHECK(latitude BETWEEN -90 AND 90), longitude REAL CHECK(longitude BETWEEN -180 AND 180),
 contact_name TEXT, contact_phone TEXT, contact_email TEXT,
 verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending','submitted','under_review','changes_requested','approved','rejected','suspended')),
 verified_at INTEGER, approved_at INTEGER, rejected_reason TEXT, suspended_reason TEXT, created_at INTEGER NOT NULL DEFAULT (unixepoch()), updated_at INTEGER NOT NULL DEFAULT (unixepoch()), version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE INDEX merchants_status ON merchants(verification_status,country_code,admin1,id);
CREATE INDEX merchants_owner ON merchants(owner_account_id);
CREATE TABLE merchant_documents (
 id TEXT PRIMARY KEY, merchant_id TEXT NOT NULL REFERENCES merchants(id), storage_key TEXT NOT NULL UNIQUE,
 type TEXT NOT NULL CHECK(type IN ('registration','identity','authorization','other')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 review_note TEXT, created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX documents_merchant ON merchant_documents(merchant_id);
CREATE TABLE merchant_products (
 id TEXT PRIMARY KEY, merchant_id TEXT NOT NULL REFERENCES merchants(id), title TEXT NOT NULL,
 subtitle TEXT, description TEXT, claims TEXT, category TEXT NOT NULL, price_display TEXT, currency TEXT CHECK(currency IS NULL OR (length(currency)=3 AND currency=upper(currency))),
 image_url TEXT NOT NULL, video_id TEXT, status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','under_review','changes_requested','approved','rejected','suspended','archived')),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)), order_index INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT (unixepoch()), updated_at INTEGER NOT NULL DEFAULT (unixepoch()), version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE INDEX products_merchant_status ON merchant_products(merchant_id,status,enabled,id);
CREATE TABLE product_links (
 id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES merchant_products(id),
 link_type TEXT NOT NULL CHECK(link_type IN ('shopee','official_store','line','external_checkout','platform_checkout','other')),
 label TEXT NOT NULL, url TEXT NOT NULL CHECK(url GLOB 'https://*' AND instr(url,char(10))=0 AND instr(url,char(13))=0),
 is_primary INTEGER NOT NULL DEFAULT 0 CHECK(is_primary IN (0,1)), enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()), updated_at INTEGER NOT NULL DEFAULT (unixepoch()), version INTEGER NOT NULL DEFAULT 1 CHECK(version>0), CHECK(link_type!='platform_checkout' OR enabled=0)
);
CREATE UNIQUE INDEX product_primary_link ON product_links(product_id) WHERE is_primary=1 AND enabled=1;
CREATE INDEX links_product ON product_links(product_id,enabled);
CREATE TABLE ad_placements (id TEXT PRIMARY KEY, requires_payment INTEGER NOT NULL CHECK(requires_payment IN (0,1)) CHECK(id NOT IN ('home_hero','home_featured') OR requires_payment=1));
INSERT INTO ad_placements VALUES ('home_hero',1),('home_featured',1),('products_featured',1),('video_featured',1);
CREATE TABLE ad_campaigns (
 id TEXT PRIMARY KEY, merchant_id TEXT NOT NULL REFERENCES merchants(id), campaign_name TEXT NOT NULL,
 placement TEXT NOT NULL REFERENCES ad_placements(id), title TEXT NOT NULL, subtitle TEXT, claims TEXT,
 image_url TEXT NOT NULL, target_url TEXT NOT NULL CHECK(target_url GLOB 'https://*'),
 locale TEXT NOT NULL, country_code TEXT NOT NULL CHECK(length(country_code)=2 AND country_code=upper(country_code)),
 start_at INTEGER NOT NULL CHECK(typeof(start_at)='integer'), end_at INTEGER NOT NULL CHECK(typeof(end_at)='integer' AND end_at>start_at),
 budget_display TEXT, price_ref TEXT,
 payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK(payment_status IN ('unpaid','pending','paid','failed','refunded')),
 review_status TEXT NOT NULL DEFAULT 'draft' CHECK(review_status IN ('draft','submitted','under_review','changes_requested','approved','rejected','suspended','archived')),
 schedule_status TEXT NOT NULL DEFAULT 'unscheduled' CHECK(schedule_status IN ('unscheduled','scheduled','cancelled')),
 active_status TEXT NOT NULL DEFAULT 'inactive' CHECK(active_status IN ('inactive','active','paused')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()), updated_at INTEGER NOT NULL DEFAULT (unixepoch()), version INTEGER NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE INDEX campaigns_public ON ad_campaigns(placement,review_status,active_status,schedule_status,start_at,end_at);
CREATE INDEX campaigns_merchant ON ad_campaigns(merchant_id,review_status);
CREATE TABLE merchant_reviews (id TEXT PRIMARY KEY, merchant_id TEXT NOT NULL REFERENCES merchants(id), reviewer_id TEXT REFERENCES merchant_accounts(id), decision TEXT NOT NULL CHECK(decision IN ('approved','rejected','changes_requested','suspended')), reason TEXT NOT NULL, notes TEXT, reviewed_at INTEGER NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE INDEX merchant_reviews_parent ON merchant_reviews(merchant_id,reviewed_at);
CREATE TRIGGER merchant_reviews_no_update BEFORE UPDATE ON merchant_reviews BEGIN SELECT RAISE(ABORT,'immutable_review'); END;
CREATE TRIGGER merchant_reviews_no_delete BEFORE DELETE ON merchant_reviews BEGIN SELECT RAISE(ABORT,'immutable_review'); END;
CREATE TABLE ad_reviews (id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL REFERENCES ad_campaigns(id), reviewer_id TEXT REFERENCES merchant_accounts(id), decision TEXT NOT NULL CHECK(decision IN ('approved','rejected','changes_requested','suspended')), reason TEXT NOT NULL, notes TEXT, reviewed_at INTEGER NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE INDEX ad_reviews_parent ON ad_reviews(campaign_id,reviewed_at);
CREATE TRIGGER ad_reviews_no_update BEFORE UPDATE ON ad_reviews BEGIN SELECT RAISE(ABORT,'immutable_review'); END;
CREATE TRIGGER ad_reviews_no_delete BEFORE DELETE ON ad_reviews BEGIN SELECT RAISE(ABORT,'immutable_review'); END;
CREATE TABLE product_reviews (id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES merchant_products(id), reviewer_id TEXT REFERENCES merchant_accounts(id), decision TEXT NOT NULL CHECK(decision IN ('approved','rejected','changes_requested','suspended')), reason TEXT NOT NULL, notes TEXT, reviewed_at INTEGER NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE INDEX product_reviews_parent ON product_reviews(product_id,reviewed_at);
CREATE TRIGGER product_reviews_no_update BEFORE UPDATE ON product_reviews BEGIN SELECT RAISE(ABORT,'immutable_review'); END;
CREATE TRIGGER product_reviews_no_delete BEFORE DELETE ON product_reviews BEGIN SELECT RAISE(ABORT,'immutable_review'); END;
CREATE TABLE ad_metrics_daily (campaign_id TEXT NOT NULL REFERENCES ad_campaigns(id), date TEXT NOT NULL CHECK(date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]' AND date(date,'+0 days') IS NOT NULL AND date(date,'+0 days')=date), impressions INTEGER NOT NULL DEFAULT 0 CHECK(typeof(impressions)='integer' AND impressions>=0), clicks INTEGER NOT NULL DEFAULT 0 CHECK(typeof(clicks)='integer' AND clicks>=0), PRIMARY KEY(campaign_id,date));
CREATE TABLE merchant_audit_logs (id TEXT PRIMARY KEY, actor_type TEXT NOT NULL CHECK(actor_type IN ('merchant','admin','system')), actor_id TEXT, action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, metadata_json TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(metadata_json)), created_at INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE INDEX audit_entity ON merchant_audit_logs(entity_type,entity_id,created_at);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON merchant_audit_logs BEGIN SELECT RAISE(ABORT,'immutable_audit'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON merchant_audit_logs BEGIN SELECT RAISE(ABORT,'immutable_audit'); END;
CREATE TRIGGER product_public_insert BEFORE INSERT ON merchant_products WHEN NEW.enabled=1 AND (NEW.status!='approved' OR NOT EXISTS(SELECT 1 FROM merchants m JOIN merchant_accounts a ON a.id=m.owner_account_id WHERE m.id=NEW.merchant_id AND m.verification_status='approved' AND a.status='approved')) BEGIN SELECT RAISE(ABORT,'product_not_eligible'); END;
CREATE TRIGGER campaign_public_insert BEFORE INSERT ON ad_campaigns WHEN NEW.active_status='active' AND (NOT EXISTS(SELECT 1 FROM merchants m JOIN merchant_accounts a ON a.id=m.owner_account_id WHERE m.id=NEW.merchant_id AND m.verification_status='approved' AND a.status='approved') OR NEW.review_status!='approved' OR NEW.schedule_status!='scheduled' OR NEW.end_at<=unixepoch() OR (NEW.payment_status!='paid' AND EXISTS(SELECT 1 FROM ad_placements WHERE id=NEW.placement AND requires_payment=1))) BEGIN SELECT RAISE(ABORT,'campaign_not_eligible'); END;
CREATE TRIGGER product_public_update BEFORE UPDATE ON merchant_products WHEN NEW.enabled=1 AND (NEW.status!='approved' OR NOT EXISTS(SELECT 1 FROM merchants m JOIN merchant_accounts a ON a.id=m.owner_account_id WHERE m.id=NEW.merchant_id AND m.verification_status='approved' AND a.status='approved')) BEGIN SELECT RAISE(ABORT,'product_not_eligible'); END;
CREATE TRIGGER campaign_public_update BEFORE UPDATE ON ad_campaigns WHEN NEW.active_status='active' AND (NOT EXISTS(SELECT 1 FROM merchants m JOIN merchant_accounts a ON a.id=m.owner_account_id WHERE m.id=NEW.merchant_id AND m.verification_status='approved' AND a.status='approved') OR NEW.review_status!='approved' OR NEW.schedule_status!='scheduled' OR NEW.end_at<=unixepoch() OR (NEW.payment_status!='paid' AND EXISTS(SELECT 1 FROM ad_placements WHERE id=NEW.placement AND requires_payment=1))) BEGIN SELECT RAISE(ABORT,'campaign_not_eligible'); END;
CREATE TRIGGER merchant_products_invalidate AFTER UPDATE OF title,subtitle,description,claims,category,price_display,currency,image_url,video_id ON merchant_products WHEN OLD.status IN ('approved','submitted','under_review') AND (OLD.title IS NOT NEW.title OR OLD.subtitle IS NOT NEW.subtitle OR OLD.description IS NOT NEW.description OR OLD.claims IS NOT NEW.claims OR OLD.category IS NOT NEW.category OR OLD.price_display IS NOT NEW.price_display OR OLD.currency IS NOT NEW.currency OR OLD.image_url IS NOT NEW.image_url OR OLD.video_id IS NOT NEW.video_id) BEGIN UPDATE merchant_products SET status='changes_requested', enabled=0,updated_at=unixepoch(),version=version+1 WHERE id=NEW.id; END;
CREATE TRIGGER ad_campaigns_invalidate AFTER UPDATE OF campaign_name,placement,title,subtitle,claims,image_url,target_url,locale,country_code,start_at,end_at,budget_display,price_ref ON ad_campaigns WHEN OLD.review_status IN ('approved','submitted','under_review') AND (OLD.campaign_name IS NOT NEW.campaign_name OR OLD.placement IS NOT NEW.placement OR OLD.title IS NOT NEW.title OR OLD.subtitle IS NOT NEW.subtitle OR OLD.claims IS NOT NEW.claims OR OLD.image_url IS NOT NEW.image_url OR OLD.target_url IS NOT NEW.target_url OR OLD.locale IS NOT NEW.locale OR OLD.country_code IS NOT NEW.country_code OR OLD.start_at IS NOT NEW.start_at OR OLD.end_at IS NOT NEW.end_at OR OLD.budget_display IS NOT NEW.budget_display OR OLD.price_ref IS NOT NEW.price_ref) BEGIN UPDATE ad_campaigns SET review_status='changes_requested', active_status='inactive',updated_at=unixepoch(),version=version+1 WHERE id=NEW.id; END;
CREATE TRIGGER merchants_invalidate AFTER UPDATE OF legal_name,display_name,business_type,tax_id,company_no,description,logo_url,cover_url,website_url,line_url,country_code,admin1,admin2,locality,address,postal_code,latitude,longitude,contact_name,contact_phone,contact_email ON merchants WHEN OLD.verification_status IN ('approved','submitted','under_review') AND (OLD.legal_name IS NOT NEW.legal_name OR OLD.display_name IS NOT NEW.display_name OR OLD.business_type IS NOT NEW.business_type OR OLD.tax_id IS NOT NEW.tax_id OR OLD.company_no IS NOT NEW.company_no OR OLD.description IS NOT NEW.description OR OLD.logo_url IS NOT NEW.logo_url OR OLD.cover_url IS NOT NEW.cover_url OR OLD.website_url IS NOT NEW.website_url OR OLD.line_url IS NOT NEW.line_url OR OLD.country_code IS NOT NEW.country_code OR OLD.admin1 IS NOT NEW.admin1 OR OLD.admin2 IS NOT NEW.admin2 OR OLD.locality IS NOT NEW.locality OR OLD.address IS NOT NEW.address OR OLD.postal_code IS NOT NEW.postal_code OR OLD.latitude IS NOT NEW.latitude OR OLD.longitude IS NOT NEW.longitude OR OLD.contact_name IS NOT NEW.contact_name OR OLD.contact_phone IS NOT NEW.contact_phone OR OLD.contact_email IS NOT NEW.contact_email) BEGIN UPDATE merchants SET verification_status='changes_requested', approved_at=NULL, verified_at=NULL,updated_at=unixepoch(),version=version+1 WHERE id=NEW.id; END;
CREATE TRIGGER links_invalidate_insert AFTER INSERT ON product_links BEGIN UPDATE merchant_products SET status=CASE WHEN status IN ('approved','submitted','under_review') THEN 'changes_requested' ELSE status END,enabled=0,version=version+1,updated_at=unixepoch() WHERE id=NEW.product_id; END;
CREATE TRIGGER links_invalidate_update AFTER UPDATE ON product_links BEGIN UPDATE merchant_products SET status=CASE WHEN status IN ('approved','submitted','under_review') THEN 'changes_requested' ELSE status END,enabled=0,version=version+1,updated_at=unixepoch() WHERE id=NEW.product_id; END;
CREATE TRIGGER links_invalidate_delete AFTER DELETE ON product_links BEGIN UPDATE merchant_products SET status=CASE WHEN status IN ('approved','submitted','under_review') THEN 'changes_requested' ELSE status END,enabled=0,version=version+1,updated_at=unixepoch() WHERE id=OLD.product_id; END;
CREATE TRIGGER links_no_reparent BEFORE UPDATE OF product_id ON product_links WHEN OLD.product_id!=NEW.product_id BEGIN SELECT RAISE(ABORT,'immutable_parent'); END;
CREATE TRIGGER merchant_unpublish AFTER UPDATE OF verification_status ON merchants WHEN NEW.verification_status!='approved' BEGIN UPDATE merchant_products SET enabled=0,version=version+1 WHERE merchant_id=NEW.id; UPDATE ad_campaigns SET active_status='inactive',version=version+1 WHERE merchant_id=NEW.id; END;
CREATE TRIGGER account_unpublish AFTER UPDATE OF status ON merchant_accounts WHEN NEW.status!='approved' BEGIN UPDATE merchant_products SET enabled=0,version=version+1 WHERE merchant_id IN (SELECT id FROM merchants WHERE owner_account_id=NEW.id); UPDATE ad_campaigns SET active_status='inactive',version=version+1 WHERE merchant_id IN (SELECT id FROM merchants WHERE owner_account_id=NEW.id); END;
CREATE VIEW public_merchants AS SELECT m.id,m.display_name,m.business_type,m.description,m.logo_url,m.cover_url,m.website_url,m.line_url,m.country_code,m.admin1,m.admin2,m.locality,m.address,m.postal_code,m.latitude,m.longitude FROM merchants m JOIN merchant_accounts a ON a.id=m.owner_account_id WHERE m.verification_status='approved' AND a.status='approved';
CREATE VIEW public_products AS SELECT p.id,p.merchant_id,p.title,p.subtitle,p.description,p.category,p.price_display,p.currency,p.image_url,p.video_id,p.order_index FROM merchant_products p JOIN public_merchants m ON m.id=p.merchant_id WHERE p.status='approved' AND p.enabled=1;
CREATE VIEW public_product_links AS SELECT l.id,l.product_id,l.link_type,l.label,l.url,l.is_primary FROM product_links l JOIN public_products p ON p.id=l.product_id WHERE l.enabled=1 AND l.link_type!='platform_checkout';
CREATE VIEW public_campaigns AS SELECT c.id,c.merchant_id,c.placement,c.title,c.subtitle,c.image_url,c.target_url,c.locale,c.country_code,c.start_at,c.end_at FROM ad_campaigns c JOIN public_merchants m ON m.id=c.merchant_id JOIN ad_placements p ON p.id=c.placement WHERE c.review_status='approved' AND (p.requires_payment=0 OR c.payment_status='paid') AND c.schedule_status='scheduled' AND c.active_status='active' AND c.start_at<=unixepoch() AND c.end_at>unixepoch();

CREATE TRIGGER merchants_no_reparent BEFORE UPDATE OF owner_account_id ON merchants WHEN OLD.owner_account_id!=NEW.owner_account_id BEGIN SELECT RAISE(ABORT,'immutable_parent'); END;

CREATE TRIGGER merchant_products_no_reparent BEFORE UPDATE OF merchant_id ON merchant_products WHEN OLD.merchant_id!=NEW.merchant_id BEGIN SELECT RAISE(ABORT,'immutable_parent'); END;

CREATE TRIGGER ad_campaigns_no_reparent BEFORE UPDATE OF merchant_id ON ad_campaigns WHEN OLD.merchant_id!=NEW.merchant_id BEGIN SELECT RAISE(ABORT,'immutable_parent'); END;
