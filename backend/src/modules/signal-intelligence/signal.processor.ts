import { Signal, ProcessedSignal, Emotion, Topic, EmotionalAngle } from "./signal.types";
import { artistProfile } from "../../config/artist.profile";
import { getLearningMultiplier } from "../performance-engine/performance.service";

// ── Emotion detection keywords ────────────────────────────────────────────────

const EMOTION_MAP: Record<Emotion, string[]> = {
  hype:  ["fire", "lit", "banger", "crazy", "wild", "insane", "omg", "slaps", "hard", "iconic", "go off", "goat"],
  love:  ["love", "heart", "miss", "forever", "beautiful", "cute", "baby", "adore", "crush", "soulmate", "together"],
  pain:  ["hurt", "sad", "cry", "broken", "alone", "tears", "depressed", "healing", "lost", "goodbye", "struggle"],
  flex:  ["rich", "bag", "drip", "expensive", "luxury", "boss", "money", "grind", "hustle", "winning", "success"],
  vibe:  ["chill", "vibes", "mood", "aesthetic", "lowkey", "cozy", "energy", "peace", "flow", "feels", "relax"],
};

const TOPIC_MAP: Record<Topic, string[]> = {
  music:     ["beat", "song", "track", "album", "artist", "producer", "lyrics", "melody", "remix", "sound", "music"],
  dance:     ["dance", "choreography", "moves", "step", "groove", "routine", "twerk", "slay"],
  lifestyle: ["routine", "morning", "daily", "life", "productivity", "habits", "schedule", "wellness"],
  romance:   ["love", "relationship", "date", "couple", "partner", "marry", "kiss", "boyfriend", "girlfriend"],
  fashion:   ["outfit", "drip", "fit", "style", "wear", "brand", "fashion", "ootd", "clothes"],
  food:      ["eat", "food", "recipe", "cook", "taste", "restaurant", "meal", "snack"],
  general:   [],
};

// ── Street/spiritual keyword bank (PRIESST-specific) ─────────────────────────

const STREET_SPIRITUAL_KEYWORDS = [
  // Hustle & survival
  "hustle", "grind", "struggle", "survive", "survival", "come up", "come-up",
  "broke", "hungry", "sacrifice", "earn", "paid", "made it", "grind daily",
  // Faith & spiritual
  "prayer", "pray", "faith", "god", "blessed", "bless", "grace", "lord",
  "church", "miracle", "spiritual", "spirit", "trust", "believe",
  // Street & real life
  "real talk", "truth", "street", "hood", "real", "raw", "honest",
  "Lagos", "Naija", "Nigeria", "Abuja", "naija", "nigerian",
  // Family & roots
  "family", "mama", "mother", "father", "dad", "mum", "home", "roots",
  "brother", "sister", "loyalty",
];

const NIGERIAN_AUDIENCE_MARKERS = [
  "naija", "lagos", "abuja", "nigeria", "nigerian", "yoruba", "igbo", "hausa",
  "pidgin", "sapa", "japa", "oga", "baba", "nawa", "afrobeats", "afropop",
  "afrosounds", "afro-pop", "nollywood",
];

const STORY_MARKERS = [
  "story", "real talk", "my experience", "how i", "i was", "growing up",
  "they said", "she said", "he said", "honest", "confession", "never forget",
  "remember when", "lesson", "truth", "this is for",
];

const IRRELEVANT_PATTERNS = [
  "party", "club", "nightclub", "twerk", "comedy skit", "prank",
  "makeup tutorial", "skincare routine", "unboxing", "product review",
  "dance tutorial", "follow for follow", "celebrity gossip",
];

// ── Helper: generic keyword detect ───────────────────────────────────────────

function extractHashtags(text: string): string[] {
  return [...new Set((text.match(/#[\w]+/g) ?? []).map((h) => h.toLowerCase()))];
}

function cleanCaption(text: string): string {
  return text
    .replace(/#[\w]+/g, "")
    .replace(/@[\w.]+/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\n+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function detect<T extends string>(
  text: string,
  map: Record<T, string[]>,
  fallback: T
): T {
  const lower = text.toLowerCase();
  let best: T = fallback;
  let bestCount = 0;
  for (const [key, keywords] of Object.entries(map) as [T, string[]][]) {
    const count = keywords.filter((k) => lower.includes(k)).length;
    if (count > bestCount) { bestCount = count; best = key; }
  }
  return best;
}

function extractHook(caption: string, keyword: string): string {
  const clean = cleanCaption(caption);
  if (!clean) return keyword;
  const sentence = clean.split(/[.!?\n]/)[0]?.trim() ?? clean;
  const words = sentence.split(/\s+/);
  return (words.length > 8 ? words.slice(0, 8).join(" ") + "…" : sentence) || keyword;
}

// ── Emotional angle derivation ────────────────────────────────────────────────
// Maps the raw emotion + topic + caption keywords to PRIESST's 6 content angles.

function deriveEmotionalAngle(
  emotion: Emotion,
  topic: Topic,
  caption: string
): EmotionalAngle {
  const text = caption.toLowerCase();

  // Faith signals (spiritual language takes priority)
  if (/prayer|pray|faith|god\b|lord|grace|blessed|miracle|spiritual|believe/.test(text)) {
    return "faith";
  }
  // Family signals
  if (/\bmama\b|mother|father|\bdad\b|\bmum\b|family|sibling|brother|sister|\bhome\b|roots/.test(text)) {
    return "family";
  }
  // Gratitude signals (made it, success, looking back)
  if (/grateful|gratitude|thank\b|blessed|made it|level up|glow up|win\b|success/.test(text)) {
    return "gratitude";
  }
  // Street / raw life
  if (/street|hood|naija|lagos|real talk|raw|no cap/.test(text)) {
    return "street";
  }

  // Emotion fallback mapping
  const angleByEmotion: Record<Emotion, EmotionalAngle> = {
    pain:  "pain",
    love:  "family",
    flex:  "struggle",
    hype:  "street",
    vibe:  "faith",
  };
  return angleByEmotion[emotion];
}

// ── Profile relevance: 4-axis PRIESST-specific scoring (0–100) ───────────────

function calcProfileRelevance(
  emotion: Emotion,
  topic: Topic,
  platform: string,
  keyword: string,
  caption: string
): number {
  const text = `${caption} ${keyword}`.toLowerCase();
  let score = 0;

  // ── AXIS 1: Emotional depth match (0–25) ─────────────────────────────────
  // PRIESST's palette: emotional, raw, reflective, gritty, spiritual.
  // Pure hype / surface energy is a weak match.
  const emotionDepth: Record<Emotion, number> = {
    pain:  25,  // core PRIESST emotion — raw vulnerability
    vibe:  18,  // reflective/atmospheric — fits storytelling
    love:  15,  // fits when deep, not shallow pop
    flex:  10,  // hustle narrative can work if grounded
    hype:  5,   // surface energy — rarely a story fit
  };
  score += emotionDepth[emotion];

  // ── AXIS 2: Street/spiritual alignment (0–25) ─────────────────────────────
  // High: content touching hustle, faith, family, Nigeria, real life.
  // Zero: content that is purely party/club/comedy/beauty.
  const isIrrelevant = IRRELEVANT_PATTERNS.some((w) => text.includes(w));
  if (!isIrrelevant) {
    const streetHits = STREET_SPIRITUAL_KEYWORDS.filter((w) =>
      text.includes(w.toLowerCase())
    ).length;
    // Base 5 (not explicitly irrelevant) + 4 per keyword hit, capped at 25
    score += Math.min(25, 5 + streetHits * 4);
  }
  // irrelevant content → 0 on this axis (no points added)

  // ── AXIS 3: Nigerian audience overlap (0–25) ──────────────────────────────
  // TikTok/Instagram content featuring Nigerian cultural markers or youth signals.
  const nigerianHits = NIGERIAN_AUDIENCE_MARKERS.filter((w) => text.includes(w)).length;
  const platformFit  = ["tiktok", "instagram"].includes(platform) ? 10 : 5;
  const musicTopicFit = topic === "music" ? 5 : 0;
  score += Math.min(25, nigerianHits * 7 + platformFit + musicTopicFit);

  // ── AXIS 4: Storytelling / content-style compatibility (0–25) ────────────
  // PRIESST creates story-driven content. Signals with narrative depth score higher.
  // Dance tutorials, product reviews, and challenge-only content score low.
  const storyTopics: Topic[] = ["music", "lifestyle", "romance"];
  const topicBase  = storyTopics.includes(topic) ? 10 : (topic === "general" ? 5 : 3);
  const storyHits  = STORY_MARKERS.filter((w) => text.includes(w)).length;
  const antiHits   = IRRELEVANT_PATTERNS.filter((w) => text.includes(w)).length;
  score += Math.min(25, Math.max(0, topicBase + storyHits * 5 - antiHits * 8));

  return Math.min(100, Math.max(0, Math.round(score)));
}

// ── Song matching: picks the most relevant PRIESST track for this signal ─────

function matchSong(emotionalAngle: EmotionalAngle, topic: Topic): string {
  const catalog = artistProfile.songCatalog.filter((s) => s.push);

  // Score each pushable song by theme overlap
  const scored = catalog.map((song) => {
    let pts = 0;
    // Angle → theme matching
    const angleThemes: Record<EmotionalAngle, string[]> = {
      struggle: ["hustle", "grind", "growth", "street", "survival", "ambition", "come up"],
      pain:     ["hustle", "grind", "growth", "survival"],   // KURIMA's grit
      faith:    ["faith", "prayer", "hope", "spiritual", "trust", "God", "believe", "wish"],
      gratitude: ["family", "love", "home", "gratitude", "mother", "loyalty", "roots"],
      family:   ["family", "love", "home", "gratitude", "mother", "loyalty", "roots"],
      street:   ["hustle", "grind", "street", "come up", "survival"],
    };
    const targetThemes = angleThemes[emotionalAngle] ?? [];
    pts += song.themes.filter((t) => targetThemes.includes(t)).length * 10;
    return { song, pts };
  });

  scored.sort((a, b) => b.pts - a.pts);
  // Prefer primary project when tie or no clear winner
  const best = scored[0];
  if (!best || best.pts === 0) {
    return artistProfile.activeProjects.find((p) => p.priority === "primary")?.title ?? "KURIMA";
  }
  return best.song.title;
}

// ── Artist-personalised content idea ─────────────────────────────────────────

function buildContentIdea(
  emotion: Emotion,
  topic: Topic,
  emotionalAngle: EmotionalAngle,
  hook: string,
  profileRelevance: number,
  suggestedSong: string
): string {
  const name  = artistProfile.name;
  const style = artistProfile.contentStyle;

  if (profileRelevance >= 70) {
    const ideas: Record<EmotionalAngle, string> = {
      pain:
        `${name} — one uncut take. Start with "${hook}". No intro, no setup. ` +
        `Just the moment. Let the pain speak. Close with a bar from ${suggestedSong}.`,
      struggle:
        `${name} — show the come-up story. "${hook}" as the hook, then cut to ` +
        `the real behind-the-scenes grind. No fake flex. Push ${suggestedSong} at the close.`,
      faith:
        `${name} — late-night, soft light, honest moment. Open with "${hook}" ` +
        `and let it breathe. Faith content for the ones still waiting on their breakthrough. ` +
        `${suggestedSong} in the background.`,
      gratitude:
        `${name} — show where you came from vs where you are. "${hook}" as the frame. ` +
        `Gratitude content performs deep for your audience. Tie ${suggestedSong} into the story.`,
      family:
        `${name} — raw family moment or a tribute. "${hook}" sets the tone. ` +
        `Your audience leads with loyalty — they need to see yours. ${suggestedSong} as the soundtrack.`,
      street:
        `${name} — street-level storytelling. "${hook}" hits the feed first. ` +
        `Unpolished on purpose. This is for Lagos. This is for Naija. Close on ${suggestedSong}.`,
    };
    return ideas[emotionalAngle];
  }

  if (profileRelevance >= 40) {
    return (
      `${name} can reframe this ${topic} trend through a street-spiritual lens. ` +
      `Use "${hook}" as the entry point, then tell a real story from your journey. ` +
      `Pair with ${suggestedSong} to keep it authentic.`
    );
  }

  return (
    `Low match for ${name}'s current direction — this ${topic} trend around "${hook}" ` +
    `leans too far from your story-driven brand. Skip or wait for a deeper angle.`
  );
}

// ── Final score (weighted by performance learning) ────────────────────────────

function calcFinalScore(
  eng: number,
  vrl: number,
  relevance: number,
  emotion: Emotion,
  topic: Topic
): number {
  const base       = eng * 0.35 + vrl * 0.45 + relevance * 0.20;
  const multiplier = getLearningMultiplier(emotion, topic);
  return Math.round(Math.min(100, base * multiplier) * 10) / 10;
}

// ── Public API ────────────────────────────────────────────────────────────────

export function processSignal(signal: Signal): ProcessedSignal {
  const hashtags     = extractHashtags(signal.caption);
  const cleaned      = cleanCaption(signal.caption);
  const searchText   = `${signal.caption} ${signal.keyword}`;

  const emotion      = detect<Emotion>(searchText, EMOTION_MAP, "vibe");
  const topic        = detect<Topic>(searchText, TOPIC_MAP, "general");
  const hook         = extractHook(signal.caption, signal.keyword);
  const emotionalAngle = deriveEmotionalAngle(emotion, topic, cleaned);
  const suggestedSong  = matchSong(emotionalAngle, topic);

  const profileRelevance = calcProfileRelevance(
    emotion, topic, signal.platform, signal.keyword, cleaned
  );

  const contentIdea = buildContentIdea(
    emotion, topic, emotionalAngle, hook, profileRelevance, suggestedSong
  );

  return {
    id:              signal.id,
    platform:        signal.platform,
    keyword:         signal.keyword,
    cleanedCaption:  cleaned,
    hashtags,
    hook,
    emotion,
    topic,
    emotionalAngle,
    contentIdea,
    engagementScore: signal.engagementScore,
    viralityScore:   signal.viralityScore,
    profileRelevance,
    finalScore:      calcFinalScore(
      signal.engagementScore, signal.viralityScore,
      profileRelevance, emotion, topic
    ),
    collectedAt:     signal.collectedAt,
  };
}

export function processSignals(signals: Signal[]): ProcessedSignal[] {
  return signals.map(processSignal);
}
