-- Google sign-in accounts: one row per visitor identity, keyed by the
-- provider's stable subject id. Sessions (already in 0001) point here.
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
