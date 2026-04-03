-- Migration 009: Fan Identity Layer
-- Converts classified YouTube comment intelligence into reusable fan profiles
-- and fan signals. fan_profiles is unique per (platform, username).

-- ── fan_profiles ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS fan_profiles (
  id                   UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  platform             TEXT        NOT NULL,
  username             TEXT        NOT NULL,
  display_name         TEXT        NULL,
  profile_url          TEXT        NULL,
  first_seen_at        TIMESTAMPTZ DEFAULT NOW(),
  last_seen_at         TIMESTAMPTZ DEFAULT NOW(),
  total_comments       INTEGER     DEFAULT 0,
  total_likes_received INTEGER     DEFAULT 0,
  superfan_score       INTEGER     DEFAULT 0,
  audience_segment     TEXT        NULL,
  source_song          TEXT        NULL,
  created_at           TIMESTAMPTZ DEFAULT NOW(),
  updated_at           TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_fan_profiles_platform_username UNIQUE (platform, username)
);

ALTER TABLE fan_profiles DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_fan_profiles_platform
  ON fan_profiles (platform);

CREATE INDEX IF NOT EXISTS idx_fan_profiles_score
  ON fan_profiles (superfan_score DESC);

CREATE INDEX IF NOT EXISTS idx_fan_profiles_last_seen
  ON fan_profiles (last_seen_at DESC);

CREATE INDEX IF NOT EXISTS idx_fan_profiles_source_song
  ON fan_profiles (source_song);

-- ── fan_signals ───────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS fan_signals (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_profile_id        UUID        REFERENCES fan_profiles(id) ON DELETE CASCADE,
  raw_comment_id        UUID        REFERENCES comments_raw(id) ON DELETE SET NULL,
  classified_comment_id UUID        REFERENCES comments_classified(id) ON DELETE SET NULL,
  signal_type           TEXT        NOT NULL,
  sentiment             TEXT        NOT NULL,
  intensity             TEXT        NOT NULL,
  mentioned_song        TEXT        NULL,
  quoted_lyric          TEXT        NULL,
  action_signal         TEXT        NULL,
  audience_signal       TEXT        NULL,
  like_count            INTEGER     DEFAULT 0,
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE fan_signals DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_fan_signals_profile
  ON fan_signals (fan_profile_id);

CREATE INDEX IF NOT EXISTS idx_fan_signals_type
  ON fan_signals (signal_type);

CREATE INDEX IF NOT EXISTS idx_fan_signals_created
  ON fan_signals (created_at DESC);
