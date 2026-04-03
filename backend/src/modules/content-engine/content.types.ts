export interface VideoConcept {
  scene:       string;  // concrete, filmable scene description
  visualStyle: string;  // aesthetic / visual direction
  mood:        string;  // emotional tone
}

export interface PlatformStrategy {
  priority: string[];  // platforms in priority order
  bestTime: string;    // optimal posting window
  format:   string;    // reel / short / quote / thread
}

/**
 * Fan capture CTA embedded in every content recommendation.
 * Drives fans from content → owned audience (Telegram circle).
 */
export interface CaptureCTA {
  type:         "telegram";
  keyword:      string;        // normalised keyword (e.g. "kurima", "1111")
  message:      string;        // caption-ready copy matching tone & song
  telegramLink: string | null; // null if TELEGRAM_BOT_USERNAME not set
}

export interface ContentRecommendation {
  signalId:              string;
  hook:                  string;
  videoConcept:          VideoConcept;
  caption:               string;
  hashtags:              string[];
  platformStrategy:      PlatformStrategy;
  suggestedSong:         string;
  emotionalAngle:        string;
  whyItFits:             string;
  cta:                   string;
  profileRelevanceScore: number;

  // Fan capture layer
  captureCTA:              CaptureCTA;
  suggestedCaptureKeyword: string;   // e.g. "KURIMA", "1111"
  captureObjective:        string;   // one-line goal for this fan journey
}
