-- Migration 013: Leads table + Channel Ingestion Jobs
-- leads:                canonical lead record per (platform, username), 0-100 score, lifecycle status
-- channel_ingestion_jobs: YouTube channels queued for periodic scraping

-- ── Leads ────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS leads (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_profile_id      UUID        REFERENCES fan_profiles(id) ON DELETE SET NULL,
  platform            TEXT        NOT NULL,
  username            TEXT        NOT NULL,
  display_name        TEXT,
  profile_url         TEXT,
  source_comment_id   UUID        REFERENCES comments_classified(id) ON DELETE SET NULL,
  source_video_url    TEXT,

  -- Scoring
  lead_score          INTEGER     NOT NULL DEFAULT 0 CHECK (lead_score >= 0 AND lead_score <= 100),
  score_tier          TEXT        NOT NULL DEFAULT 'cold'
                                  CHECK (score_tier IN ('cold','warm','hot','vip')),
  score_history       JSONB       NOT NULL DEFAULT '[]',
  last_scored_at      TIMESTAMPTZ DEFAULT NOW(),

  -- Lifecycle
  status              TEXT        NOT NULL DEFAULT 'new'
                                  CHECK (status IN ('new','contacted','qualified','converted','churned')),
  trigger_type        TEXT,
  recommended_action  TEXT,
  action_taken        TEXT,
  action_taken_at     TIMESTAMPTZ,
  notes               TEXT,

  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT uq_leads_platform_username UNIQUE (platform, username)
);

ALTER TABLE leads DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_leads_score        ON leads (lead_score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_tier         ON leads (score_tier);
CREATE INDEX IF NOT EXISTS idx_leads_status       ON leads (status);
CREATE INDEX IF NOT EXISTS idx_leads_fan_profile  ON leads (fan_profile_id);
CREATE INDEX IF NOT EXISTS idx_leads_created      ON leads (created_at DESC);

-- ── Channel Ingestion Jobs ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS channel_ingestion_jobs (
  id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_url             TEXT        NOT NULL UNIQUE,
  channel_id              TEXT,
  channel_name            TEXT,
  max_videos              INTEGER     NOT NULL DEFAULT 10,
  max_comments_per_video  INTEGER     NOT NULL DEFAULT 50,
  status                  TEXT        NOT NULL DEFAULT 'active'
                                      CHECK (status IN ('active','paused','error')),
  last_run_at             TIMESTAMPTZ,
  next_run_at             TIMESTAMPTZ,
  last_video_count        INTEGER,
  last_comment_count      INTEGER,
  last_inserted_count     INTEGER,
  error_message           TEXT,
  created_at              TIMESTAMPTZ DEFAULT NOW(),
  updated_at              TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE channel_ingestion_jobs DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_channel_jobs_status   ON channel_ingestion_jobs (status);
CREATE INDEX IF NOT EXISTS idx_channel_jobs_next_run ON channel_ingestion_jobs (next_run_at ASC NULLS FIRST);

-- Seed PRIESST's own channel for immediate scraping (replace with real channel URL)
INSERT INTO channel_ingestion_jobs (channel_url, channel_name, max_videos, max_comments_per_video)
VALUES
  ('https://www.youtube.com/@PRIESST', 'PRIESST', 15, 100)
ON CONFLICT (channel_url) DO NOTHING;
