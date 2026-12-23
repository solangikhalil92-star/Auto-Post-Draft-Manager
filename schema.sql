-- Final schema reference for a fresh Auto Post Draft Manager database.
-- Existing databases should use the ordered migrations in /migrations instead.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TEXT NOT NULL,
  last_login_at TEXT
);
CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions(user_id);
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS blogs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  created_at TEXT NOT NULL,
  owner_id TEXT NOT NULL DEFAULT 'legacy-admin'
);
CREATE INDEX IF NOT EXISTS idx_blogs_owner ON blogs(owner_id);
CREATE TABLE IF NOT EXISTS drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  blog_id INTEGER,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT,
  keyword TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL,
  owner_id TEXT NOT NULL DEFAULT 'legacy-admin',
  FOREIGN KEY (blog_id) REFERENCES blogs(id)
);
CREATE INDEX IF NOT EXISTS idx_drafts_blog ON drafts(blog_id);
CREATE INDEX IF NOT EXISTS idx_drafts_owner ON drafts(owner_id);
CREATE TABLE IF NOT EXISTS research (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  keyword TEXT NOT NULL,
  category TEXT,
  created_at TEXT NOT NULL,
  blog_id INTEGER,
  details TEXT,
  owner_id TEXT NOT NULL DEFAULT 'legacy-admin',
  FOREIGN KEY (blog_id) REFERENCES blogs(id)
);
CREATE INDEX IF NOT EXISTS idx_research_keyword ON research(keyword);
CREATE INDEX IF NOT EXISTS idx_research_owner ON research(owner_id);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  blog_id INTEGER,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  owner_id TEXT NOT NULL DEFAULT 'legacy-admin',
  FOREIGN KEY (blog_id) REFERENCES blogs(id)
);
CREATE INDEX IF NOT EXISTS idx_categories_owner ON categories(owner_id);
CREATE TABLE IF NOT EXISTS blogger_auth (
  id INTEGER PRIMARY KEY CHECK(id=1),
  email TEXT,
  refresh_token_enc TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS blogger_oauth_state (
  state TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS blogger_blog_map (
  local_blog_id INTEGER PRIMARY KEY,
  blogger_blog_id TEXT NOT NULL,
  blogger_blog_url TEXT,
  updated_at TEXT NOT NULL
);
