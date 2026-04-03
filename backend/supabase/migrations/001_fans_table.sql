-- ============================================================
-- PRIESST Growth OS — Fan Capture Engine
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- fans table
CREATE TABLE IF NOT EXISTS fans (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at        TIMESTAMPTZ NOT NULL    DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL    DEFAULT NOW(),
  username          TEXT        NULL,
  telegram_user_id  TEXT        NULL        UNIQUE,
  first_name        TEXT        NULL,
  last_name         TEXT        NULL,
  source_platform   TEXT        NULL,
  source_signal_id  TEXT        NULL,
  source_content_id TEXT        NULL,
  entry_keyword     TEXT        NULL,
  emotional_angle   TEXT        NULL,
  status            TEXT        NOT NULL    DEFAULT 'captured',
  joined_at         TIMESTAMPTZ NOT NULL    DEFAULT NOW(),
  last_active_at    TIMESTAMPTZ NOT NULL    DEFAULT NOW(),
  notes             TEXT        NULL
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_fans_telegram_user_id ON fans (telegram_user_id);
CREATE INDEX IF NOT EXISTS idx_fans_source_signal_id ON fans (source_signal_id);
CREATE INDEX IF NOT EXISTS idx_fans_source_platform  ON fans (source_platform);
CREATE INDEX IF NOT EXISTS idx_fans_entry_keyword    ON fans (entry_keyword);
CREATE INDEX IF NOT EXISTS idx_fans_status           ON fans (status);

-- updated_at auto-trigger
CREATE OR REPLACE FUNCTION fans_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS fans_updated_at ON fans;

CREATE TRIGGER fans_updated_at
  BEFORE UPDATE ON fans
  FOR EACH ROW
  EXECUTE FUNCTION fans_set_updated_at();

-- RLS: disable for service-role access (server uses service key)
ALTER TABLE fans DISABLE ROW LEVEL SECURITY;
