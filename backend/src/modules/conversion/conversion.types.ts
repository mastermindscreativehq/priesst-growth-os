// ── Database row ──────────────────────────────────────────────────────────────
export interface StreamEvent {
  id:               string;
  created_at:       string;
  fan_id:           string | null;
  source_platform:  string | null;
  entry_keyword:    string | null;
  sequence_key:     string | null;
  step_key:         string | null;
  destination:      string;
  destination_type: string;
  song_key:         string | null;
  clicked:          boolean;
  notes:            string | null;
}

// ── Input for tracking a click/stream event ───────────────────────────────────
export interface TrackStreamEventInput {
  fanId?:          string;
  sourcePlatform?: string;
  entryKeyword?:   string;
  sequenceKey?:    string;
  stepKey?:        string;
  destination:     string;
  destinationType: string;
  songKey?:        string;
  notes?:          string;
}

// ── Aggregated summary ────────────────────────────────────────────────────────
export interface ConversionSummary {
  totalEvents:   number;
  byDestination: Record<string, number>;
  bySong:        Record<string, number>;
  bySequence:    Record<string, number>;
  byKeyword:     Record<string, number>;
  topFans:       Array<{ fanId: string; name: string; events: number }>;
}
