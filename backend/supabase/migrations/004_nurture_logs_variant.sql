-- Add variant tracking to nurture_logs
-- Allows A/B variant attribution per nurture step
ALTER TABLE nurture_logs ADD COLUMN IF NOT EXISTS variant_key TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_nurture_logs_variant_key ON nurture_logs(variant_key);
