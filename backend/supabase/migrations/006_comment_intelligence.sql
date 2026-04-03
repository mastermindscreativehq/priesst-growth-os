-- Migration 006: Comment Intelligence Engine — Phase 1 (ingestion only)
-- Creates tables for raw comment storage, classification results,
-- growth reports, and viral alerts. Phase 1 only uses comments_raw.

-- ── comments_raw ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS comments_raw (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  platform            TEXT        NOT NULL,
  platform_post_id    TEXT        NULL,
  platform_comment_id TEXT        NULL,
  parent_comment_id   TEXT        NULL,
  username            TEXT        NULL,
  display_name        TEXT        NULL,
  song_mentioned      TEXT        NULL,
  content_url         TEXT        NULL,
  comment_text        TEXT        NOT NULL,
  like_count          INTEGER     DEFAULT 0,
  reply_count         INTEGER     DEFAULT 0,
  scraped_at          TIMESTAMPTZ DEFAULT NOW(),
  processed           BOOLEAN     DEFAULT FALSE,
  batch_id            TEXT        NULL,
  metadata            JSONB       DEFAULT '{}'::jsonb
);

ALTER TABLE comments_raw DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_comments_raw_platform
  ON comments_raw (platform);

CREATE INDEX IF NOT EXISTS idx_comments_raw_song
  ON comments_raw (song_mentioned);

CREATE INDEX IF NOT EXISTS idx_comments_raw_processed
  ON comments_raw (processed);

CREATE INDEX IF NOT EXISTS idx_comments_raw_batch
  ON comments_raw (batch_id);

CREATE INDEX IF NOT EXISTS idx_comments_raw_scraped_at
  ON comments_raw (scraped_at DESC);

-- ── comments_classified ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS comments_classified (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  raw_comment_id        UUID        REFERENCES comments_raw(id) ON DELETE CASCADE,
  category              TEXT        NOT NULL,
  sentiment             TEXT        NOT NULL,
  intensity             TEXT        NOT NULL,
  confidence            TEXT        NULL,
  requires_human_review BOOLEAN     DEFAULT FALSE,
  quoted_lyric          TEXT        NULL,
  mentioned_song        TEXT        NULL,
  mentioned_artist      TEXT        NULL,
  audience_signal       TEXT        NULL,
  action_signal         TEXT        NULL,
  classified_at         TIMESTAMPTZ DEFAULT NOW(),
  classification_json   JSONB       DEFAULT '{}'::jsonb
);

ALTER TABLE comments_classified DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_comments_classified_raw_id
  ON comments_classified (raw_comment_id);

CREATE INDEX IF NOT EXISTS idx_comments_classified_category
  ON comments_classified (category);

CREATE INDEX IF NOT EXISTS idx_comments_classified_sentiment
  ON comments_classified (sentiment);

-- ── growth_reports ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS growth_reports (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start   DATE        NOT NULL,
  week_end     DATE        NOT NULL,
  report_json  JSONB       NOT NULL,
  generated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE growth_reports DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_growth_reports_week
  ON growth_reports (week_start DESC);

-- ── viral_alerts ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS viral_alerts (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type  TEXT        NOT NULL,
  confidence  TEXT        NOT NULL,
  alert_json  JSONB       NOT NULL,
  detected_at TIMESTAMPTZ DEFAULT NOW(),
  status      TEXT        DEFAULT 'open'
);

ALTER TABLE viral_alerts DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_viral_alerts_status
  ON viral_alerts (status);

CREATE INDEX IF NOT EXISTS idx_viral_alerts_detected_at
  ON viral_alerts (detected_at DESC);
