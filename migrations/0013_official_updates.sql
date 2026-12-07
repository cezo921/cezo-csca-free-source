CREATE TABLE official_updates (
  id TEXT PRIMARY KEY,
  checked_at INTEGER NOT NULL,
  succeeded_at INTEGER,
  changed_at INTEGER,
  status TEXT NOT NULL,
  etag TEXT,
  snapshot TEXT CHECK(snapshot IS NULL OR json_valid(snapshot))
);
