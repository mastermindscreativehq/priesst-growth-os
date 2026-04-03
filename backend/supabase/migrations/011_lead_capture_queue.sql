-- Migration 011: Lead Capture Queue
-- Queues recommended actions derived from hot lead signals and superfan scores.
-- One row per (fan_profile_id, source_comment_id, recommended_action) — deduped.

CREATE TABLE IF NOT EXISTS lead_capture_queue (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_profile_id     UUID        NOT NULL REFERENCES fan_profiles(id)         ON DELETE CASCADE,
  source_comment_id  UUID        NOT NULL REFERENCES comments_classified(id)  ON DELETE CASCADE,
  source_platform    TEXT        NOT NULL,
  trigger_type       TEXT        NOT NULL,
  recommended_action TEXT        NOT NULL,
  status             TEXT        NOT NULL DEFAULT 'pending',
  destination_type   TEXT,
  destination_value  TEXT,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  updated_at         TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT uq_lcq_profile_comment_action
    UNIQUE (fan_profile_id, source_comment_id, recommended_action)
);

ALTER TABLE lead_capture_queue DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_lcq_status   ON lead_capture_queue (status);
CREATE INDEX IF NOT EXISTS idx_lcq_profile  ON lead_capture_queue (fan_profile_id);
CREATE INDEX IF NOT EXISTS idx_lcq_created  ON lead_capture_queue (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lcq_action   ON lead_capture_queue (recommended_action);
