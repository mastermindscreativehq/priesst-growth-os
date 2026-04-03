-- Migration 008: Multi-platform comment schema expansion
-- Adds artist_mentioned, comment_published_at (platform-native timestamp),
-- and raw_payload (full API response) to comments_raw.

ALTER TABLE comments_raw
  ADD COLUMN IF NOT EXISTS artist_mentioned     TEXT        NULL,
  ADD COLUMN IF NOT EXISTS comment_published_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS raw_payload          JSONB       DEFAULT '{}'::jsonb;

-- Index for filtering by mentioned artist
CREATE INDEX IF NOT EXISTS idx_comments_raw_artist
  ON comments_raw (artist_mentioned);

-- Index for time-range queries using platform-native publish time
CREATE INDEX IF NOT EXISTS idx_comments_raw_published_at
  ON comments_raw (comment_published_at DESC);
