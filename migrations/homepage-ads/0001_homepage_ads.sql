-- Independent owner-controlled ads. Never apply to the Production DB.
CREATE TABLE IF NOT EXISTS homepage_ads (
 id TEXT PRIMARY KEY CHECK(id IN ('hero-2','hero-3','product-1')),
 slot TEXT NOT NULL UNIQUE CHECK(slot=id),
 ad_type TEXT NOT NULL CHECK((id='product-1' AND ad_type='product') OR (id IN ('hero-2','hero-3') AND ad_type='banner')),
 label TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', subtitle TEXT NOT NULL DEFAULT '',
 image_url TEXT NOT NULL DEFAULT '', mobile_image_url TEXT NOT NULL DEFAULT '',
 cta_label TEXT NOT NULL DEFAULT '', target_url TEXT NOT NULL DEFAULT '', youtube_url TEXT NOT NULL DEFAULT '',
 sponsored_label TEXT NOT NULL DEFAULT '毛孩好物' CHECK(sponsored_label IN ('精選好物','合作推薦','毛孩好物')),
 locale TEXT NOT NULL CHECK(locale IN ('zh-TW','en-US')), enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
 order_index INTEGER NOT NULL DEFAULT 0 CHECK(order_index BETWEEN 0 AND 99),
 start_at TEXT, end_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK(start_at IS NULL OR end_at IS NULL OR start_at < end_at)
);
CREATE INDEX IF NOT EXISTS homepage_ads_public ON homepage_ads(locale,enabled,order_index);
