-- Migration 007: add source_query to comments_raw
-- Tracks which search term / hashtag sourced each comment

ALTER TABLE comments_raw
  ADD COLUMN IF NOT EXISTS source_query TEXT NULL;

-- Index for filtering by source query
CREATE INDEX IF NOT EXISTS idx_comments_raw_source_query
  ON comments_raw (source_query);
