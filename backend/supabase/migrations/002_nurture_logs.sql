-- nurture_logs: one row per nurture message sent (or attempted) for a fan
CREATE TABLE IF NOT EXISTS nurture_logs (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_id        UUID        REFERENCES fans(id) ON DELETE CASCADE,
  sequence_key  TEXT        NOT NULL,
  step_key      TEXT        NOT NULL,        -- e.g. "1_welcome", "2_story", "3_cta"
  message       TEXT,
  delivered_at  TIMESTAMPTZ DEFAULT NOW(),
  status        TEXT        DEFAULT 'sent'   -- 'sent' | 'failed' | 'skipped'
);

CREATE INDEX IF NOT EXISTS idx_nurture_logs_fan_id       ON nurture_logs(fan_id);
CREATE INDEX IF NOT EXISTS idx_nurture_logs_sequence_key ON nurture_logs(sequence_key);
CREATE INDEX IF NOT EXISTS idx_nurture_logs_delivered_at ON nurture_logs(delivered_at DESC);

ALTER TABLE nurture_logs DISABLE ROW LEVEL SECURITY;
