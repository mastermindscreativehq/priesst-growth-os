export interface Signal {
  id: string;
  platform: "tiktok" | "instagram" | "youtube" | "twitter";
  keyword: string;
  caption: string;
  engagementScore: number;
  viralityScore: number;
  collectedAt: string;
}

export type Emotion = "hype" | "love" | "pain" | "flex" | "vibe";

export type Topic =
  | "music"
  | "dance"
  | "lifestyle"
  | "romance"
  | "fashion"
  | "food"
  | "general";

/**
 * Which of PRIESST's six authentic emotional angles this signal maps to.
 * Used by the content engine to route to the right song and storytelling frame.
 */
export type EmotionalAngle =
  | "pain"        // loss, heartbreak, hard times
  | "struggle"    // hustle, grind, survival, come-up
  | "faith"       // spiritual, prayer, trust, God
  | "gratitude"   // blessings, made it, family, home
  | "family"      // loyalty, love, roots, protection
  | "street";     // raw, gritty, real life, Lagos

export interface ProcessedSignal {
  id:               string;
  platform:         Signal["platform"];
  keyword:          string;
  cleanedCaption:   string;
  hashtags:         string[];
  hook:             string;
  emotion:          Emotion;
  topic:            Topic;
  emotionalAngle:   EmotionalAngle;
  contentIdea:      string;
  engagementScore:  number;
  viralityScore:    number;
  profileRelevance: number;
  finalScore:       number;
  collectedAt:      string;
}
