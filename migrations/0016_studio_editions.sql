CREATE TABLE IF NOT EXISTS game_studio_editions (
  version INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id TEXT REFERENCES game_users(id) ON DELETE SET NULL,
  stage TEXT NOT NULL CHECK(stage IN ('draft','live')),
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS game_studio_stage ON game_studio_editions(stage,version DESC);
