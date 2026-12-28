CREATE TABLE IF NOT EXISTS yc_sessions (
  id TEXT PRIMARY KEY,
  pairing TEXT UNIQUE,
  link_until INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  tg INTEGER,
  label TEXT,
  channel TEXT NOT NULL,
  order_id TEXT
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS yc_session_expiration ON yc_sessions(expires);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS yc_payments (
  id TEXT PRIMARY KEY,
  tg INTEGER NOT NULL,
  channel TEXT NOT NULL,
  shop TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount > 0),
  created INTEGER NOT NULL,
  receipt_hash TEXT NOT NULL,
  payment_id TEXT UNIQUE,
  state TEXT NOT NULL CHECK(state IN ('creating','pending','paid','refunded','canceled','failed','review')),
  token TEXT,
  paid_at INTEGER,
  transition_id TEXT,
  refunded INTEGER NOT NULL DEFAULT 0,
  next_check INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS yc_one_checkout ON yc_payments(channel,tg)
 WHERE state IN ('creating','pending','review');
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS yc_ledger ON yc_payments(channel,tg,paid_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS yc_pending ON yc_payments(channel,state,next_check);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS yc_members (
  channel TEXT NOT NULL,
  tg INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  dirty INTEGER NOT NULL DEFAULT 1,
  retry_at INTEGER NOT NULL DEFAULT 0,
  lease TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0,
  until_ms INTEGER NOT NULL DEFAULT 0,
  invited TEXT UNIQUE,
  link_end INTEGER NOT NULL DEFAULT 0,
  managed INTEGER NOT NULL DEFAULT 0,
  delivered TEXT NOT NULL DEFAULT '',
  PRIMARY KEY(channel,tg)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS yc_due ON yc_members(channel,dirty,retry_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS yc_end ON yc_members(channel,until_ms);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS yc_health (
  channel TEXT PRIMARY KEY,
  shop TEXT NOT NULL,
  checked INTEGER NOT NULL DEFAULT 0,
  ok INTEGER NOT NULL DEFAULT 0,
  problem TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS yc_limits (
  key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 0,
  reset_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS yc_rate_expiry ON yc_limits(reset_at);
