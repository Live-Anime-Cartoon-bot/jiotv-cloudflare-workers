PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS admin_credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1), password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL, iterations INTEGER NOT NULL DEFAULT 310000,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  sid_hash TEXT PRIMARY KEY, csrf_hash TEXT NOT NULL, csrf_token TEXT NOT NULL, created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON admin_sessions(expires_at);
CREATE TABLE IF NOT EXISTS verification_tokens (
  token_hash TEXT PRIMARY KEY, browser_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
  consumed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_verification_browser ON verification_tokens(browser_hash);
CREATE INDEX IF NOT EXISTS idx_verification_expiry ON verification_tokens(expires_at);
CREATE TABLE IF NOT EXISTS issued_token_hashes (
  token_hash TEXT PRIMARY KEY, issued_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS browser_sessions (
  browser_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS access_records (
  browser_hash TEXT PRIMARY KEY, granted_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_access_expiry ON access_records(expires_at);
CREATE TABLE IF NOT EXISTS shortlink_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1), api_key TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY, window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS jio_credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1), encrypted_blob TEXT NOT NULL,
  iv TEXT NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS otp_challenges (
  browser_hash TEXT PRIMARY KEY, mobile TEXT NOT NULL,
  expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
);
