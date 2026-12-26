-- Cache of public photo lookups (Wikipedia / Wikimedia Commons). url NULL = no photo found (retry after 7 days).
CREATE TABLE images (
  key TEXT PRIMARY KEY,
  url TEXT,
  page TEXT,
  checked_at INTEGER NOT NULL
);
