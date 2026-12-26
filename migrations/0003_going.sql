-- "I'm going": festival ids (built-in list) or user event ids.
CREATE TABLE going (
  user_id TEXT NOT NULL,
  festival_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, festival_id)
);
CREATE INDEX going_festival ON going(festival_id);
-- Events users add themselves; visible to the creator and their squad mates.
CREATE TABLE events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT 'Other',
  genre TEXT NOT NULL DEFAULT 'Multi-genre',
  date TEXT,
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX events_owner ON events(created_by);
