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
