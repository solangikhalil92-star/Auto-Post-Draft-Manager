-- SaaS authentication foundation; run once against the existing D1 database.
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user',created_at TEXT NOT NULL,last_login_at TEXT);
CREATE TABLE IF NOT EXISTS user_sessions (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at TEXT NOT NULL,created_at TEXT NOT NULL,FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
-- Keep all existing rows intact and assign them to the private legacy account.
ALTER TABLE blogs ADD COLUMN owner_id TEXT NOT NULL DEFAULT 'legacy-admin';
ALTER TABLE drafts ADD COLUMN owner_id TEXT NOT NULL DEFAULT 'legacy-admin';
ALTER TABLE research ADD COLUMN owner_id TEXT NOT NULL DEFAULT 'legacy-admin';
ALTER TABLE categories ADD COLUMN owner_id TEXT NOT NULL DEFAULT 'legacy-admin';
CREATE INDEX IF NOT EXISTS idx_blogs_owner ON blogs(owner_id);
CREATE INDEX IF NOT EXISTS idx_drafts_owner ON drafts(owner_id);
CREATE INDEX IF NOT EXISTS idx_research_owner ON research(owner_id);
CREATE INDEX IF NOT EXISTS idx_categories_owner ON categories(owner_id);
