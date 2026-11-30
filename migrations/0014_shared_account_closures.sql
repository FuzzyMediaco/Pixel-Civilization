CREATE TABLE game_shared_account_closures (
  user_id TEXT PRIMARY KEY REFERENCES game_users(id) ON DELETE CASCADE
);
