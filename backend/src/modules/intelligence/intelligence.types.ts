// ── Per-keyword performance ───────────────────────────────────────────────────
export interface KeywordInsight {
  keyword:        string;
  fansCaptures:   number;   // fans who entered with this keyword
  conversions:    number;   // stream_events attributed via matching sequence_key
  conversionRate: number;   // conversions / fansCaptures * 100 (0 if no fans)
}

// ── Per-sequence performance ──────────────────────────────────────────────────
export interface SequenceInsight {
  sequenceKey:  string;
  conversions:  number;
  stepBreakdown: Record<string, number>;  // step_key → click count
  bestStep:     string | null;            // step with most clicks
}

// ── Fan engagement score ──────────────────────────────────────────────────────
export interface FanScore {
  fanId:          string;
  name:           string;
  score:          number;
  clicks:         number;   // stream_events count
  stepsReceived:  number;   // nurture_logs sent count
  entryKeyword:   string | null;
  platform:       string | null;
}

// ── Step-level click attribution ──────────────────────────────────────────────
export interface StepPerformance {
  sequenceKey: string;
  stepKey:     string;
  clicks:      number;
}

// ── Full insights payload ─────────────────────────────────────────────────────
export interface IntelligenceInsights {
  bestKeyword:      KeywordInsight   | null;
  bestSequence:     SequenceInsight  | null;
  topPlatform:      string           | null;
  keywordInsights:  KeywordInsight[];
  sequenceInsights: SequenceInsight[];
  stepPerformance:  StepPerformance[];
  fanScores:        FanScore[];
  totalFans:        number;
  totalConversions: number;
  generatedAt:      string;
}
