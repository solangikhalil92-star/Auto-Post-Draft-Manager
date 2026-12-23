-- Per-user Blogger OAuth. Existing shared legacy Blogger credentials remain untouched.
CREATE TABLE IF NOT EXISTS user_blogger_auth (
  user_id TEXT PRIMARY KEY,
  email TEXT,
  refresh_token_enc TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS user_blogger_oauth_state (
  state TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS user_blogger_blog_map (
  local_blog_id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL,
  blogger_blog_id TEXT NOT NULL,
  blogger_blog_url TEXT,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY(local_blog_id) REFERENCES blogs(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_user_blogger_map_user ON user_blogger_blog_map(user_id);
