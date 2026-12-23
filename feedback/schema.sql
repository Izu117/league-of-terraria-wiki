CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY,
  created TEXT NOT NULL DEFAULT (datetime('now')),
  item TEXT NOT NULL,
  stars INTEGER NOT NULL,
  note TEXT NOT NULL
);
