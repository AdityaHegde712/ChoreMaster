-- ChoreMaster D1 Schema Initialization

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('admin', 'member'))
);

CREATE TABLE IF NOT EXISTS trackers (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  queue_order TEXT NOT NULL,
  current_index INTEGER NOT NULL DEFAULT 0,
  override_user_id TEXT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracker_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('complete', 'skip', 'swap')),
  assigned_user_id TEXT NOT NULL,
  acted_by_user_id TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
