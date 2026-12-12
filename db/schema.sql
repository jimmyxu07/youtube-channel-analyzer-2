-- Youtube Channel Analyzer: sessions, allowance counters, tracked channels,
-- orders/plans, contact messages (backend contract, D1 binding DB).
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_account_id TEXT NOT NULL,
  email TEXT,
  email_verified INTEGER,
  name TEXT,
  picture TEXT,
  created_at TEXT NOT NULL,
  last_seen_at TEXT,
  UNIQUE (provider, provider_account_id)
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS usage_counters (
  visitor_or_account_key TEXT NOT NULL,
  period TEXT NOT NULL,
  analyses_used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (visitor_or_account_key, period)
);
CREATE TABLE IF NOT EXISTS tracked_channels (
  account_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  title TEXT,
  tracked_since TEXT NOT NULL,
  PRIMARY KEY (account_id, channel_id)
);
CREATE TABLE IF NOT EXISTS tracked_snapshots (
  account_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  snapshot_date TEXT NOT NULL,
  subscribers INTEGER,
  total_views INTEGER
);
CREATE INDEX IF NOT EXISTS idx_snapshots
  ON tracked_snapshots (account_id, channel_id, snapshot_date);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  tier_id TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  status TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_ref TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS account_plans (
  account_id TEXT PRIMARY KEY,
  tier_id TEXT NOT NULL,
  period TEXT NOT NULL,
  renews_at TEXT,
  canceled_at TEXT
);
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
-- Shipsite's event record: every visit and key action the site reports through
-- POST /api/_site/events lands here (D1 binding DB). Worker-written payment
-- rows use their own table shape and "evs_" ids, never "evt_".
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at
  ON shipsite_events (occurred_at);
