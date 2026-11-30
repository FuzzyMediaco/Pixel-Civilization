CREATE TABLE game_shared_region_ferries (
  id TEXT PRIMARY KEY,
  offer_hash TEXT NOT NULL UNIQUE,
  source_room TEXT NOT NULL,
  source_owner TEXT NOT NULL REFERENCES game_users(id) ON DELETE CASCADE,
  source_terminal TEXT NOT NULL,
  destination_room TEXT,
  destination_owner TEXT REFERENCES game_users(id) ON DELETE CASCADE,
  destination_terminal TEXT,
  source_approved INTEGER,
  destination_approved INTEGER,
  active_at INTEGER,
  closed_at INTEGER,
  expires_at INTEGER NOT NULL,
  CONSTRAINT different_islands CHECK (source_room <> destination_room AND source_owner <> destination_owner),
  CONSTRAINT complete_endpoint CHECK (
    (destination_room IS NULL AND destination_owner IS NULL AND destination_terminal IS NULL)
    OR (destination_room IS NOT NULL AND destination_owner IS NOT NULL AND destination_terminal IS NOT NULL)
  ),
  CONSTRAINT require_approvals CHECK (
    active_at IS NULL OR (source_approved IS NOT NULL AND destination_approved IS NOT NULL)
  )
);
CREATE INDEX game_region_ferries_source ON game_shared_region_ferries(source_room);
CREATE INDEX game_region_ferries_destination ON game_shared_region_ferries(destination_room);
