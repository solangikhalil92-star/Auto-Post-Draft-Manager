
CREATE TABLE IF NOT EXISTS blogs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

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
  FOREIGN KEY (blog_id) REFERENCES blogs(id)
);

CREATE TABLE IF NOT EXISTS research (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  keyword TEXT NOT NULL,
  category TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  blog_id INTEGER,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (blog_id) REFERENCES blogs(id)
);

CREATE INDEX IF NOT EXISTS idx_drafts_blog
ON drafts(blog_id);

CREATE INDEX IF NOT EXISTS idx_research_keyword
ON research(keyword);
