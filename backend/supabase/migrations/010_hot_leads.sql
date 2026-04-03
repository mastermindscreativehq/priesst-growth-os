-- Migration 010: Hot Leads Table
-- Stores high-intent fan signals: POSITIVE sentiment + HIGH intensity
-- + GROWTH_HYPE or SHARE_RECOMMENDATION category.
-- Deduplication is enforced by the unique constraint on
-- (fan_profile_id, source_comment_id).

CREATE TABLE IF NOT EXISTS hot_leads (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_profile_id    UUID        NOT NULL REFERENCES fan_profiles(id) ON DELETE CASCADE,
  source_comment_id UUID        NOT NULL REFERENCES comments_classified(id) ON DELETE CASCADE,
  reason            TEXT        NOT NULL,
  created_at        TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT uq_hot_leads_profile_comment UNIQUE (fan_profile_id, source_comment_id)
);

ALTER TABLE hot_leads DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_hot_leads_profile
  ON hot_leads (fan_profile_id);

CREATE INDEX IF NOT EXISTS idx_hot_leads_created
  ON hot_leads (created_at DESC);
