-- Add bounded authentication throttling. Safe to apply once; CREATE IF NOT EXISTS is idempotent.
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
