-- stream_events: one row per tracked link click / stream attribution event
CREATE TABLE IF NOT EXISTS stream_events (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  fan_id           UUID        REFERENCES fans(id) ON DELETE CASCADE,
  source_platform  TEXT        NULL,
  entry_keyword    TEXT        NULL,
  sequence_key     TEXT        NULL,
  step_key         TEXT        NULL,
  destination      TEXT        NOT NULL,       -- 'spotify' | 'audiomack' | 'apple_music'
  destination_type TEXT        NOT NULL,       -- 'stream' | 'profile' | 'link'
  song_key         TEXT        NULL,           -- 'KURIMA' | 'FAMILY' | '1111' | 'AKONUCHE'
  clicked          BOOLEAN     DEFAULT TRUE,
  notes            TEXT        NULL
);

CREATE INDEX IF NOT EXISTS idx_stream_events_fan_id       ON stream_events(fan_id);
CREATE INDEX IF NOT EXISTS idx_stream_events_destination  ON stream_events(destination);
CREATE INDEX IF NOT EXISTS idx_stream_events_song_key     ON stream_events(song_key);
CREATE INDEX IF NOT EXISTS idx_stream_events_sequence_key ON stream_events(sequence_key);
CREATE INDEX IF NOT EXISTS idx_stream_events_created_at   ON stream_events(created_at DESC);

ALTER TABLE stream_events DISABLE ROW LEVEL SECURITY;
