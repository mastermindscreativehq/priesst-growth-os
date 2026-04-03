// ── Message variant ───────────────────────────────────────────────────────────
export interface NurtureVariant {
  key:     string;   // "v0", "v1", ...
  label:   string;   // human-readable description
  message: string;
}

// ── Variant performance (computed, not stored) ────────────────────────────────
export interface VariantPerformance {
  sequenceKey:  string;
  stepKey:      string;
  variants:     Array<{
    key:            string;
    label:          string;
    sends:          number;
    conversions:    number;
    conversionRate: number;
  }>;
  recommended:  string | null;   // key of best variant
}

// ── Traffic routing recommendation ───────────────────────────────────────────
export interface TrafficRecommendation {
  recommendedKeyword: string | null;
  reason:             string;
  conversionRate:     number;
  conversions:        number;
  fansCaptures:       number;
  deepLink:           string | null;
}

// ── High-intent fan trigger result ────────────────────────────────────────────
export interface HighIntentResult {
  threshold:      number;
  checked:        number;
  triggered:      Array<{ fanId: string; name: string; score: number; telegramId: string | null }>;
}

// ── Full optimization cycle result ────────────────────────────────────────────
export interface OptimizationResult {
  trafficRecommendation: TrafficRecommendation;
  highIntentResult:      HighIntentResult;
  alertsSent:            string[];
  variantPerformance:    VariantPerformance[];
  ranAt:                 string;
}
