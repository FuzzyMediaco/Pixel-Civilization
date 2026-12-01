CREATE TABLE IF NOT EXISTS game_operations_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES game_users(id) ON DELETE SET NULL,
  player_id TEXT REFERENCES game_users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS game_operations_log_time ON game_operations_log(created_at DESC);
CREATE TABLE IF NOT EXISTS game_staff (
  user_id TEXT PRIMARY KEY REFERENCES game_users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('support','developer','senior','affiliate')),
  active INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS game_staff_invites (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES game_users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS game_developer_applications (
  user_id TEXT PRIMARY KEY REFERENCES game_users(id) ON DELETE CASCADE,
  portfolio TEXT NOT NULL,
  statement TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted',
  setup_url TEXT,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS game_referrals (
  code TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES game_users(id) ON DELETE CASCADE,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS game_referral_signups (
  player_id TEXT PRIMARY KEY REFERENCES game_users(id) ON DELETE CASCADE,
  code TEXT NOT NULL REFERENCES game_referrals(code) ON DELETE CASCADE,
  attributed_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS game_share_rules (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  affiliate_basis_points INTEGER NOT NULL CHECK(affiliate_basis_points BETWEEN 0 AND 10000),
  total_basis_points INTEGER NOT NULL CHECK(total_basis_points BETWEEN 0 AND 10000),
  monthly_cap_cents INTEGER CHECK(monthly_cap_cents >= 0),
  effective_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS game_share_rules_scope ON game_share_rules(scope,effective_at DESC);
CREATE TABLE IF NOT EXISTS game_earnings_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES game_users(id) ON DELETE CASCADE,
  rule_id TEXT NOT NULL REFERENCES game_share_rules(id),
  provider_event TEXT NOT NULL UNIQUE,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'recorded',
  created_at INTEGER NOT NULL
);
