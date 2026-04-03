// ── Raw ingested comment ──────────────────────────────────────────────────────

export interface CommentRaw {
  id:                   string;
  platform:             string;
  platform_post_id:     string | null;
  platform_comment_id:  string | null;
  parent_comment_id:    string | null;
  username:             string | null;
  display_name:         string | null;
  song_mentioned:       string | null;
  artist_mentioned:     string | null;
  source_query:         string | null;
  content_url:          string | null;
  comment_text:         string;
  like_count:           number;
  reply_count:          number;
  comment_published_at: string | null;
  scraped_at:           string;
  processed:            boolean;
  batch_id:             string | null;
  metadata:             Record<string, unknown>;
  raw_payload:          Record<string, unknown>;
}

// ── Import payload ────────────────────────────────────────────────────────────

export interface CommentImportInput {
  platform:              string;
  platform_post_id?:     string;
  platform_comment_id?:  string;
  parent_comment_id?:    string;
  username?:             string;
  display_name?:         string;
  song_mentioned?:       string;
  artist_mentioned?:     string;
  source_query?:         string;
  content_url?:          string;
  comment_text:          string;
  like_count?:           number;
  reply_count?:          number;
  comment_published_at?: string;
  batch_id?:             string;
  metadata?:             Record<string, unknown>;
  raw_payload?:          Record<string, unknown>;
}

// ── Query filters ─────────────────────────────────────────────────────────────

export interface CommentRawFilters {
  platform?:  string;
  processed?: boolean;
  song?:      string;
  limit?:     number;
}

// ── Response shapes ───────────────────────────────────────────────────────────

export interface CommentImportResult {
  imported: number;
  skipped:  number;
  batchId:  string;
}

export interface CommentStats {
  totalRaw:         number;
  processedCount:   number;
  unprocessedCount: number;
  byPlatform:       Record<string, number>;
  bySong:           Record<string, number>;
}

// ── Classified comment (comments_classified row + joined raw fields) ──────────

export interface CommentClassified {
  id:                   string;
  raw_comment_id:       string;
  category:             string;
  sentiment:            string;
  intensity:            string;
  confidence:           string | null;
  requires_human_review: boolean;
  quoted_lyric:         string | null;
  mentioned_song:       string | null;
  mentioned_artist:     string | null;
  audience_signal:      string | null;
  action_signal:        string | null;
  classified_at:        string;
  classification_json:  Record<string, unknown>;
  // joined from comments_raw (present when fetched with select)
  comments_raw?: {
    platform:       string;
    username:       string | null;
    display_name:   string | null;
    song_mentioned: string | null;
    comment_text:   string;
    like_count:     number;
    scraped_at:     string;
  } | null;
}

// ── Filters for classified comments ──────────────────────────────────────────

export interface ClassifiedCommentFilters {
  category?:  string;
  sentiment?: string;
  song?:      string;
  platform?:  string;
  limit?:     number;
}

// ── Result of a classify run ──────────────────────────────────────────────────

export interface ClassifyRunResult {
  processed:  number;
  classified: number;
  failed:     number;
  skipped:    number;
}

// ── Growth report (growth_reports row) ───────────────────────────────────────

export interface ReportContent {
  headline:        string;
  topInsight:      string;
  audienceMoment:  string;
  songPerformance: string;
  criticalFlag?:   string | null;
  actionItems:     string[];
  weeklyNarrative: string;
  // keep narrative type-compatible with callClaude return
  narrative?:      unknown;
  stats: {
    totalComments: number;
    byCategory:    Record<string, number>;
    bySentiment:   Record<string, number>;
    bySong:        Record<string, number>;
    byPlatform:    Record<string, number>;
  };
}

export interface GrowthReport {
  id:           string;
  week_start:   string;
  week_end:     string;
  report_json:  ReportContent;
  generated_at: string;
}

// ── Viral alert (viral_alerts row) ────────────────────────────────────────────

export interface AlertContent {
  headline:       string;
  description:    string;
  recommendation: string;
  evidence:       string[];
  windowHours:    number;
  count:          number;
  rawData?:       Record<string, unknown>;
}

export interface ViralAlert {
  id:          string;
  alert_type:  string;
  confidence:  string;
  alert_json:  AlertContent;
  detected_at: string;
  status:      string;
}

export interface ViralAlertScanResult {
  windowHours:    number;
  totalComments:  number;
  alertsDetected: number;
  alerts:         ViralAlert[];
}

// ── Aggregated insights ───────────────────────────────────────────────────────

export interface CommentInsights {
  topCategories:         { category: string; count: number; percentage: number }[];
  topSongsMentioned:     { song: string; count: number }[];
  topQuotedLyrics:       { lyric: string; count: number }[];
  topDiscoveryPlatforms: { platform: string; count: number }[];
  topAudienceSignals:    { signal: string; count: number }[];
  criticismCount:        number;
  hypeCount:             number;
  totalClassified:       number;
}
