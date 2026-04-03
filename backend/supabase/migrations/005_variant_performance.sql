-- Migration 005: variant_performance
-- Stores the winning variant per (sequence_key, step_key).
-- Updated by the optimization scheduler on each cycle.
-- Warmed into memory on server startup so variant selection is fast
-- from the first nurture send.

CREATE TABLE IF NOT EXISTS variant_performance (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence_key    TEXT        NOT NULL,
  step_key        TEXT        NOT NULL,
  winning_variant TEXT        NOT NULL,
  sends           INTEGER     DEFAULT 0,
  conversions     INTEGER     DEFAULT 0,
  conversion_rate NUMERIC(5, 2) DEFAULT 0,
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (sequence_key, step_key)
);

ALTER TABLE variant_performance DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_variant_performance_path
  ON variant_performance (sequence_key, step_key);
