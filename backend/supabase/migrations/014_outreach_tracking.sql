-- Migration 014: Outreach Tracking
--
-- outreach_messages:  every message sent/queued to a lead (Telegram or manual)
-- lead_capture_links: unique Telegram deep links per lead for capture attribution
-- stream_events:      add lead_id column to track conversions from leads

-- ── Outreach Messages ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS outreach_messages (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id           UUID        NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  fan_id            UUID        REFERENCES fans(id) ON DELETE SET NULL,

  -- Message
  template_key      TEXT        NOT NULL,     -- warm_invite | hot_ambassador | vip_personal
  channel           TEXT        NOT NULL DEFAULT 'telegram'
                                CHECK (channel IN ('telegram','manual','capture_link')),
  telegram_chat_id  TEXT,                     -- set when channel = 'telegram'
  message_body      TEXT        NOT NULL,
  capture_link      TEXT,                     -- Telegram deep link embedded in message

  -- Delivery state
  status            TEXT        NOT NULL DEFAULT 'pending'
                                CHECK (status IN ('pending','sent','failed','replied','converted')),
  sent_at           TIMESTAMPTZ,
  failed_reason     TEXT,

  -- Reply tracking
  replied_at        TIMESTAMPTZ,
  reply_text        TEXT,

  -- Conversion tracking (linked stream_event)
  converted_at      TIMESTAMPTZ,
  conversion_event_id UUID,

  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE outreach_messages DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_outreach_lead_id  ON outreach_messages (lead_id);
CREATE INDEX IF NOT EXISTS idx_outreach_status   ON outreach_messages (status);
CREATE INDEX IF NOT EXISTS idx_outreach_fan_id   ON outreach_messages (fan_id);
CREATE INDEX IF NOT EXISTS idx_outreach_created  ON outreach_messages (created_at DESC);

-- ── Lead Capture Links ────────────────────────────────────────────────────────
-- Each lead gets a unique link_code → Telegram ?start=lead_{code}
-- When they click + start bot, the fan gets linked back to this lead.

CREATE TABLE IF NOT EXISTS lead_capture_links (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id           UUID        NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  link_code         TEXT        NOT NULL UNIQUE,   -- e.g. "ld_a3f9x2"
  telegram_link     TEXT,                          -- full https://t.me/BOT?start=lead_CODE
  full_url          TEXT,                          -- trackable redirect (future)
  clicked_count     INTEGER     NOT NULL DEFAULT 0,
  converted_fan_id  UUID        REFERENCES fans(id) ON DELETE SET NULL,
  converted_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT uq_capture_link_lead UNIQUE (lead_id)  -- one active link per lead
);

ALTER TABLE lead_capture_links DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_capture_links_code    ON lead_capture_links (link_code);
CREATE INDEX IF NOT EXISTS idx_capture_links_lead_id ON lead_capture_links (lead_id);

-- ── stream_events: add lead_id for lead-to-conversion attribution ─────────────

ALTER TABLE stream_events
  ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES leads(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_stream_events_lead_id
  ON stream_events (lead_id)
  WHERE lead_id IS NOT NULL;
