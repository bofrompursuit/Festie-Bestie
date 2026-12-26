-- Festie Bestie on Cloudflare D1 (free tier). Anonymous device accounts; all writes go through /api/v1.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  tier TEXT NOT NULL DEFAULT 'free',          -- server-controlled only (no API sets it)
  created_at INTEGER NOT NULL
);
CREATE TABLE artists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  stage TEXT,
  start_time TEXT,
  end_time TEXT,
  created_by TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE favorites (
  user_id TEXT NOT NULL,
  artist_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, artist_id)
);
CREATE INDEX favorites_artist ON favorites(artist_id);
CREATE INDEX favorites_recent ON favorites(created_at);
CREATE TABLE squads (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  owner TEXT NOT NULL,
  meetup_lat REAL,
  meetup_lng REAL,
  meetup_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE TABLE squad_members (
  squad_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  lat REAL,
  lng REAL,
  battery INTEGER,
  seen_at INTEGER,
  PRIMARY KEY (squad_id, user_id)
);
CREATE INDEX squad_members_user ON squad_members(user_id);
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  squad_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX messages_squad ON messages(squad_id, created_at);
CREATE TABLE pings (
  id TEXT PRIMARY KEY,
  squad_id TEXT NOT NULL,
  to_user TEXT NOT NULL,
  from_name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX pings_to ON pings(to_user, created_at);

INSERT INTO artists (id, name, genre, image, stage, start_time, end_time, created_by, created_at) VALUES
  ('a1', 'The Strokes', 'Indie Rock', '', 'Main Stage', '20:00', '21:30', NULL, 0),
  ('a2', 'SZA', 'R&B', '', 'Main Stage', '21:00', '22:30', NULL, 0),
  ('a3', 'Kendrick Lamar', 'Hip Hop', '', 'Main Stage', '18:00', '19:00', NULL, 0),
  ('a4', 'Tame Impala', 'Psychedelic', '', 'Bacardi Stage', '19:30', '21:00', NULL, 0),
  ('a5', 'Lizzo', 'Pop', '', 'Bacardi Stage', '16:00', '17:30', NULL, 0);
