-- NEXORA AI — Cloudflare D1 Database Schema (SQLite)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS signals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT NOT NULL,
  asset_class TEXT NOT NULL CHECK (asset_class IN ('GOLD', 'FOREX', 'CRYPTO')),
  timeframe TEXT NOT NULL CHECK (timeframe IN ('M15', 'H1', 'H4')),
  signal TEXT NOT NULL CHECK (signal IN ('BUY', 'SELL', 'NO_TRADE')),
  confidence_score INTEGER NOT NULL DEFAULT 0,
  market_regime TEXT,
  entry_type TEXT CHECK (entry_type IN ('MARKET', 'LIMIT', 'STOP', 'NONE')),
  entry_price REAL,
  sl_price REAL,
  tp1_price REAL,
  tp2_price REAL,
  tp3_price REAL,
  risk_reward_tp1 REAL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (
    status IN ('ACTIVE', 'TP1_HIT', 'TP2_HIT', 'TP3_HIT', 'SL_HIT', 'EXPIRED', 'SKIPPED')
  ),
  mfe REAL NOT NULL DEFAULT 0,
  mae REAL NOT NULL DEFAULT 0,
  confluence_json TEXT,
  invalidation_reason TEXT,
  summary TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS market_snapshots (
  symbol TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  last_price REAL NOT NULL,
  atr_14 REAL,
  rsi_14 REAL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (symbol, timeframe)
);

CREATE INDEX IF NOT EXISTS idx_signals_symbol_status ON signals(symbol, status);
CREATE INDEX IF NOT EXISTS idx_signals_asset_class ON signals(asset_class);
CREATE INDEX IF NOT EXISTS idx_signals_created_at ON signals(created_at DESC);
