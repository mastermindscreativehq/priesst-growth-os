// ── Database row (matches fans table schema exactly) ─────────────────────────
export interface Fan {
  id:                string;
  created_at:        string;
  updated_at:        string;
  username:          string | null;
  telegram_user_id:  string | null;
  first_name:        string | null;
  last_name:         string | null;
  source_platform:   string | null;
  source_signal_id:  string | null;
  source_content_id: string | null;
  entry_keyword:     string | null;
  emotional_angle:   string | null;
  status:            string;
  joined_at:         string;
  last_active_at:    string;
  notes:             string | null;
}

// ── Input for capturing a new fan ─────────────────────────────────────────────
export interface CaptureFanInput {
  username?:        string;
  telegramUserId?:  string;
  firstName?:       string;
  lastName?:        string;
  sourcePlatform?:  string;
  sourceSignalId?:  string;
  sourceContentId?: string;
  entryKeyword?:    string;
  emotionalAngle?:  string;
  notes?:           string;
}

// ── Query filters for GET /api/fans ──────────────────────────────────────────
export interface FanFilters {
  sourcePlatform?: string;
  entryKeyword?:   string;
  status?:         string;
}

// ── GET /api/fans/summary response shape ─────────────────────────────────────
export interface FanSummary {
  totalFans:        number;
  byPlatform:       Record<string, number>;
  byKeyword:        Record<string, number>;
  byEmotionalAngle: Record<string, number>;
}
