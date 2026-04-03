CREATE TABLE IF NOT EXISTS comments_raw (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  platform              TEXT        NOT NULL,
  platform_post_id      TEXT        NULL,
  platform_comment_id   TEXT        NULL,
  parent_comment_id     TEXT        NULL,
  username              TEXT        NULL,
  display_name          TEXT        NULL,
  song_mentioned        TEXT        NULL,
  content_url           TEXT        NULL,
  comment_text          TEXT        NOT NULL,
  like_count            INTEGER     DEFAULT 0,
  reply_count           INTEGER     DEFAULT 0,
  scraped_at            TIMESTAMPTZ DEFAULT NOW(),
  processed             BOOLEAN     DEFAULT FALSE,
  batch_id              TEXT        NULL,
  metadata              JSONB       DEFAULT '{}'::jsonb,
  source_query          TEXT        NULL,
  artist_mentioned      TEXT        NULL,
  comment_published_at  TIMESTAMPTZ NULL,
  raw_payload           JSONB       DEFAULT '{}'::jsonb
);

ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS platform_post_id      TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS platform_comment_id   TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS parent_comment_id     TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS username              TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS display_name          TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS song_mentioned        TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS content_url           TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS like_count            INTEGER     DEFAULT 0;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS reply_count           INTEGER     DEFAULT 0;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS scraped_at            TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS processed             BOOLEAN     DEFAULT FALSE;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS batch_id              TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS metadata              JSONB       DEFAULT '{}'::jsonb;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS source_query          TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS artist_mentioned      TEXT        NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS comment_published_at  TIMESTAMPTZ NULL;
ALTER TABLE comments_raw ADD COLUMN IF NOT EXISTS raw_payload           JSONB       DEFAULT '{}'::jsonb;

ALTER TABLE comments_raw DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_comments_raw_platform       ON comments_raw (platform);
CREATE INDEX IF NOT EXISTS idx_comments_raw_song           ON comments_raw (song_mentioned);
CREATE INDEX IF NOT EXISTS idx_comments_raw_processed      ON comments_raw (processed);
CREATE INDEX IF NOT EXISTS idx_comments_raw_batch          ON comments_raw (batch_id);
CREATE INDEX IF NOT EXISTS idx_comments_raw_scraped_at     ON comments_raw (scraped_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_raw_source_query   ON comments_raw (source_query);
CREATE INDEX IF NOT EXISTS idx_comments_raw_artist         ON comments_raw (artist_mentioned);
CREATE INDEX IF NOT EXISTS idx_comments_raw_published_at   ON comments_raw (comment_published_at DESC);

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

ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS confidence            TEXT        NULL;
ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS requires_human_review BOOLEAN     DEFAULT FALSE;
ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS quoted_lyric          TEXT        NULL;
ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS mentioned_song        TEXT        NULL;
ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS mentioned_artist      TEXT        NULL;
ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS audience_signal       TEXT        NULL;
ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS action_signal         TEXT        NULL;
ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS classified_at         TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE comments_classified ADD COLUMN IF NOT EXISTS classification_json   JSONB       DEFAULT '{}'::jsonb;

ALTER TABLE comments_classified DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_comments_classified_raw_id    ON comments_classified (raw_comment_id);
CREATE INDEX IF NOT EXISTS idx_comments_classified_category  ON comments_classified (category);
CREATE INDEX IF NOT EXISTS idx_comments_classified_sentiment ON comments_classified (sentiment);
CREATE INDEX IF NOT EXISTS idx_comments_classified_at        ON comments_classified (classified_at DESC);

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

ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS display_name         TEXT        NULL;
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS profile_url          TEXT        NULL;
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS first_seen_at        TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS last_seen_at         TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS total_comments       INTEGER     DEFAULT 0;
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS total_likes_received INTEGER     DEFAULT 0;
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS superfan_score       INTEGER     DEFAULT 0;
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS audience_segment     TEXT        NULL;
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS source_song          TEXT        NULL;
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS created_at           TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE fan_profiles ADD COLUMN IF NOT EXISTS updated_at           TIMESTAMPTZ DEFAULT NOW();

DO $$ BEGIN
  ALTER TABLE fan_profiles ADD CONSTRAINT uq_fan_profiles_platform_username UNIQUE (platform, username);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE fan_profiles DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_fan_profiles_platform    ON fan_profiles (platform);
CREATE INDEX IF NOT EXISTS idx_fan_profiles_score       ON fan_profiles (superfan_score DESC);
CREATE INDEX IF NOT EXISTS idx_fan_profiles_last_seen   ON fan_profiles (last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_fan_profiles_source_song ON fan_profiles (source_song);

CREATE TABLE IF NOT EXISTS fan_signals (
  id                    UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_profile_id        UUID        NOT NULL REFERENCES fan_profiles(id) ON DELETE CASCADE,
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

ALTER TABLE fan_signals ADD COLUMN IF NOT EXISTS raw_comment_id        UUID        NULL;
ALTER TABLE fan_signals ADD COLUMN IF NOT EXISTS classified_comment_id UUID        NULL;
ALTER TABLE fan_signals ADD COLUMN IF NOT EXISTS mentioned_song        TEXT        NULL;
ALTER TABLE fan_signals ADD COLUMN IF NOT EXISTS quoted_lyric          TEXT        NULL;
ALTER TABLE fan_signals ADD COLUMN IF NOT EXISTS action_signal         TEXT        NULL;
ALTER TABLE fan_signals ADD COLUMN IF NOT EXISTS audience_signal       TEXT        NULL;
ALTER TABLE fan_signals ADD COLUMN IF NOT EXISTS like_count            INTEGER     DEFAULT 0;
ALTER TABLE fan_signals ADD COLUMN IF NOT EXISTS created_at            TIMESTAMPTZ DEFAULT NOW();

DO $$ BEGIN
  ALTER TABLE fan_signals ADD CONSTRAINT fk_fan_signals_fan_profile
    FOREIGN KEY (fan_profile_id) REFERENCES fan_profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE fan_signals ADD CONSTRAINT fk_fan_signals_raw_comment
    FOREIGN KEY (raw_comment_id) REFERENCES comments_raw(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE fan_signals ADD CONSTRAINT fk_fan_signals_classified_comment
    FOREIGN KEY (classified_comment_id) REFERENCES comments_classified(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE fan_signals DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_fan_signals_profile ON fan_signals (fan_profile_id);
CREATE INDEX IF NOT EXISTS idx_fan_signals_type    ON fan_signals (signal_type);
CREATE INDEX IF NOT EXISTS idx_fan_signals_created ON fan_signals (created_at DESC);

CREATE TABLE IF NOT EXISTS hot_leads (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_profile_id    UUID        NOT NULL REFERENCES fan_profiles(id) ON DELETE CASCADE,
  source_comment_id UUID        NOT NULL REFERENCES comments_classified(id) ON DELETE CASCADE,
  reason            TEXT        NOT NULL,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_hot_leads_profile_comment UNIQUE (fan_profile_id, source_comment_id)
);

ALTER TABLE hot_leads ADD COLUMN IF NOT EXISTS reason     TEXT        NULL;
ALTER TABLE hot_leads ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

DO $$ BEGIN
  ALTER TABLE hot_leads ADD CONSTRAINT fk_hot_leads_fan_profile
    FOREIGN KEY (fan_profile_id) REFERENCES fan_profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE hot_leads ADD CONSTRAINT fk_hot_leads_source_comment
    FOREIGN KEY (source_comment_id) REFERENCES comments_classified(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE hot_leads ADD CONSTRAINT uq_hot_leads_profile_comment UNIQUE (fan_profile_id, source_comment_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE hot_leads DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_hot_leads_profile ON hot_leads (fan_profile_id);
CREATE INDEX IF NOT EXISTS idx_hot_leads_created ON hot_leads (created_at DESC);

CREATE TABLE IF NOT EXISTS lead_capture_queue (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  fan_profile_id     UUID        NOT NULL REFERENCES fan_profiles(id) ON DELETE CASCADE,
  source_comment_id  UUID        NOT NULL REFERENCES comments_classified(id) ON DELETE CASCADE,
  source_platform    TEXT        NOT NULL,
  trigger_type       TEXT        NOT NULL,
  recommended_action TEXT        NOT NULL,
  status             TEXT        NOT NULL DEFAULT 'pending',
  destination_type   TEXT        NULL,
  destination_value  TEXT        NULL,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  updated_at         TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_lcq_profile_comment_action UNIQUE (fan_profile_id, source_comment_id, recommended_action)
);

ALTER TABLE lead_capture_queue ADD COLUMN IF NOT EXISTS source_platform    TEXT        NULL;
ALTER TABLE lead_capture_queue ADD COLUMN IF NOT EXISTS trigger_type       TEXT        NULL;
ALTER TABLE lead_capture_queue ADD COLUMN IF NOT EXISTS recommended_action TEXT        NULL;
ALTER TABLE lead_capture_queue ADD COLUMN IF NOT EXISTS status             TEXT        NOT NULL DEFAULT 'pending';
ALTER TABLE lead_capture_queue ADD COLUMN IF NOT EXISTS destination_type   TEXT        NULL;
ALTER TABLE lead_capture_queue ADD COLUMN IF NOT EXISTS destination_value  TEXT        NULL;
ALTER TABLE lead_capture_queue ADD COLUMN IF NOT EXISTS created_at         TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE lead_capture_queue ADD COLUMN IF NOT EXISTS updated_at         TIMESTAMPTZ DEFAULT NOW();

DO $$ BEGIN
  ALTER TABLE lead_capture_queue ADD CONSTRAINT fk_lcq_fan_profile
    FOREIGN KEY (fan_profile_id) REFERENCES fan_profiles(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE lead_capture_queue ADD CONSTRAINT fk_lcq_source_comment
    FOREIGN KEY (source_comment_id) REFERENCES comments_classified(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE lead_capture_queue ADD CONSTRAINT uq_lcq_profile_comment_action
    UNIQUE (fan_profile_id, source_comment_id, recommended_action);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE lead_capture_queue DISABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_lcq_status   ON lead_capture_queue (status);
CREATE INDEX IF NOT EXISTS idx_lcq_profile  ON lead_capture_queue (fan_profile_id);
CREATE INDEX IF NOT EXISTS idx_lcq_created  ON lead_capture_queue (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lcq_action   ON lead_capture_queue (recommended_action);
