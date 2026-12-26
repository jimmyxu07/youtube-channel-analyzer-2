-- 0005: analysis cache + export metering (backend contract).
-- Each /api/analyze result is stored for 7 days so a signed-in paid tier can
-- export it as CSV/PDF (contract: analysis_cache, retention 7 days).
CREATE TABLE IF NOT EXISTS analysis_cache (
  analysis_id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS analysis_cache_created_idx ON analysis_cache (created_at);
-- Exports share the analyses counter; the column exists so the meter can
-- report exports beside analyses (backend contract's usage_counters.exports).
ALTER TABLE usage_counters ADD COLUMN exports_used INTEGER NOT NULL DEFAULT 0;
