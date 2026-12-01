PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY, category TEXT NOT NULL, brand TEXT NOT NULL, model TEXT NOT NULL,
  release_year INTEGER NOT NULL, release_date TEXT, record TEXT NOT NULL CHECK(json_valid(record))
);
CREATE INDEX IF NOT EXISTS products_category ON products(category, release_year);
CREATE TABLE IF NOT EXISTS specifications (
  product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE IF NOT EXISTS retailers (id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS price_observations (
  id INTEGER PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id),
  retailer_id TEXT NOT NULL REFERENCES retailers(id), price_cents INTEGER NOT NULL CHECK(price_cents>0),
  captured_at TEXT NOT NULL, source_url TEXT NOT NULL, scope TEXT NOT NULL, availability TEXT NOT NULL,
  UNIQUE(product_id, retailer_id, captured_at)
);
CREATE INDEX IF NOT EXISTS prices_latest ON price_observations(product_id, retailer_id, captured_at DESC);
CREATE TABLE IF NOT EXISTS bundles (
  id TEXT PRIMARY KEY, retailer_id TEXT NOT NULL REFERENCES retailers(id),
  name TEXT NOT NULL, record TEXT NOT NULL CHECK(json_valid(record))
);
CREATE TABLE IF NOT EXISTS bundle_parts (
  bundle_id TEXT NOT NULL REFERENCES bundles(id) ON DELETE CASCADE,
  category TEXT NOT NULL, product_id TEXT NOT NULL REFERENCES products(id),
  PRIMARY KEY(bundle_id, category)
);
CREATE TABLE IF NOT EXISTS bundle_observations (
  id INTEGER PRIMARY KEY, bundle_id TEXT NOT NULL REFERENCES bundles(id),
  price_cents INTEGER NOT NULL CHECK(price_cents>0), regular_cents INTEGER NOT NULL,
  captured_at TEXT NOT NULL, source_url TEXT NOT NULL,
  UNIQUE(bundle_id, captured_at)
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS builds (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 70),
  bundle_id TEXT REFERENCES bundles(id) ON DELETE SET NULL, notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS builds_owner ON builds(session_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS build_parts (
  build_id TEXT NOT NULL REFERENCES builds(id) ON DELETE CASCADE,
  category TEXT NOT NULL, product_id TEXT NOT NULL REFERENCES products(id),
  PRIMARY KEY(build_id, category)
);
CREATE TABLE IF NOT EXISTS build_quotes (
  build_id TEXT NOT NULL REFERENCES builds(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id), price_cents INTEGER NOT NULL CHECK(price_cents>0),
  PRIMARY KEY(build_id, product_id)
);
