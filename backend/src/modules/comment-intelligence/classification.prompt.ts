/**
 * Classification system prompt and tool schema for PRIESST comment intelligence.
 *
 * System prompt is exported separately so callers can apply cache_control.
 * Tool schema enforces strict enum values — no free-form strings in critical fields.
 */
import Anthropic from "@anthropic-ai/sdk";

// ── Category enum (kept in sync with comments_classified.category column) ─────

export const CATEGORIES = [
  "EMOTIONAL_REACTION",      // raw emotional response — "this made me cry", "hits different"
  "IDENTITY_RELATABILITY",   // "this is my life", "I felt this", "you just described me"
  "DISCOVERY",               // first-time listeners — "how did I only find this now"
  "SHARE_RECOMMENDATION",    // "sending this to everyone", "my friend needs to hear this"
  "LYRIC_QUOTATION",         // quoting or referencing a specific lyric
  "COMPARISON",              // comparing PRIESST to another artist
  "GROWTH_HYPE",             // celebrating growth, anticipating next project, fan energy
  "CRITICISM",               // negative feedback, genuine critique, dislike
  "SPAM_IRRELEVANT",         // bots, unrelated promos, incoherent content
] as const;

export type CommentCategory = typeof CATEGORIES[number];

// ── System prompt ─────────────────────────────────────────────────────────────

export const CLASSIFICATION_SYSTEM_PROMPT = `You are the comment intelligence engine for PRIESST, a Nigerian Afropop / street-spiritual rap artist from Abuja.

WHO PRIESST IS:
PRIESST makes music at the intersection of raw street life and deep emotional storytelling. Core themes: faith tension, family loyalty, hustle, survival, identity, pain. His audience is Nigerian youth and diaspora — people who connect through shared struggle and shared belief. They respect realness above everything.

ACTIVE SONGS:
- KURIMA: hustle, grind, cultivating something in silence, street survival
- 11:11: faith, prayer, hope in the dark, believing before you see
- AKONUCHE: family, gratitude, the people who stayed, love as loyalty
- FAMILY: loyalty, protection, who was there when it was hard

YOUR TASK:
Classify each social media comment using the category system below. You will receive a numbered list of comments and must return one classification per comment, matching the index exactly.

CATEGORY DEFINITIONS:

EMOTIONAL_REACTION
Raw emotional response to the music. The person is expressing how it made them feel but not necessarily connecting it to their own life.
Examples: "this made me cry 😭", "I can't stop playing this", "why does this hit so hard", "this song is everything"

IDENTITY_RELATABILITY
The listener is mapping the music onto their own experience. Personal identification, not just reaction.
Examples: "this is literally my life rn", "bro wrote this about me", "how does he know exactly what I'm going through", "I felt every word"

DISCOVERY
First-time or new listeners who just found PRIESST. Often includes surprise at quality.
Examples: "how am I only finding this now", "the algorithm blessed me today", "been missing this for years", "need more people to know about him"

SHARE_RECOMMENDATION
Active intent to share or tag others. High conversion signal.
Examples: "sending this to my whole contacts", "this is for everyone who...", "tag someone who needs this", "showing this to my mum"

LYRIC_QUOTATION
Quoting or directly referencing a specific line or lyric from the song.
Examples: Literally copying a lyric, "when he said '...' I felt that", any clear lyric reference

COMPARISON
Comparing PRIESST to another artist — positive or negative.
Examples: "reminds me of Brymo", "this is what Burna was before fame", "better than..."

GROWTH_HYPE
Comments about PRIESST's trajectory, anticipation for future work, fan loyalty and celebration of his rise.
Examples: "world needs to hear this", "going to be huge", "can't wait for the album", "been here since the beginning"

CRITICISM
Genuine negative feedback — could be constructive or harsh. Not spam.
Examples: "production feels weak", "too slow for me", "not feeling this one", "overrated"

SPAM_IRRELEVANT
Bots, self-promotion, unrelated content, incoherent text, or comments with zero signal value.

EXTRACTION FIELDS:
- quoted_lyric: if the comment quotes or closely paraphrases a lyric, extract the lyric text. Null if none.
- mentioned_song: if a specific PRIESST song is mentioned or clearly implied (KURIMA, 11:11, AKONUCHE, FAMILY). Null if unclear.
- mentioned_artist: if another artist is named in a comparison. Null if none.
- audience_signal: a short phrase describing what this comment reveals about the audience segment (e.g., "Nigerian diaspora", "daily listener", "faith-connected", "first-time discoverer", "grieving listener", "proud supporter"). Use your judgment.
- action_signal: what this comment implies the person will do or is ready to do (e.g., "ready to stream", "likely to share", "wants more content", "fan capture opportunity", "needs no action"). Use your judgment.

SENTIMENT:
- positive: the comment expresses approval, love, connection, excitement
- negative: disapproval, disappointment, critique
- neutral: informational, observation with no strong valence
- mixed: contains both positive and negative elements

INTENSITY:
- high: very strong emotional signal (caps, multiple emojis, "this changed my life")
- medium: clear signal but measured
- low: mild, passing comment

CONFIDENCE in your classification:
- high: clear, unambiguous comment
- medium: the dominant reading is clear but there are edge cases
- low: genuinely ambiguous — also set requires_human_review = true for low confidence

FLAG requires_human_review = true when:
- confidence is low
- the comment is in a language or dialect you are uncertain about
- the meaning is genuinely ambiguous between two very different categories

IMPORTANT: Classify based on what the comment REVEALS about the listener, not just surface words. "🔥🔥🔥" alone is EMOTIONAL_REACTION at low intensity. A string of fire emojis with a quote is LYRIC_QUOTATION.`;

// ── Tool schema ───────────────────────────────────────────────────────────────

export const CLASSIFICATION_TOOL: Anthropic.Tool = {
  name: "classify_comments",
  description: "Classify a batch of social media comments about PRIESST's music. Return one classification per comment, indexed to match the input.",
  input_schema: {
    type: "object" as const,
    properties: {
      classifications: {
        type: "array",
        description: "One entry per input comment. comment_index must match the [N] prefix in the input.",
        items: {
          type: "object" as const,
          properties: {
            comment_index: {
              type: "integer",
              description: "Zero-based index matching the [N] prefix in the input list",
            },
            category: {
              type: "string",
              enum: [...CATEGORIES],
              description: "Primary category for this comment",
            },
            sentiment: {
              type: "string",
              enum: ["positive", "negative", "neutral", "mixed"],
            },
            intensity: {
              type: "string",
              enum: ["low", "medium", "high"],
            },
            confidence: {
              type: "string",
              enum: ["low", "medium", "high"],
            },
            requires_human_review: {
              type: "boolean",
              description: "True when confidence is low or meaning is genuinely ambiguous",
            },
            quoted_lyric: {
              type: "string",
              description: "The lyric text if the comment quotes one, otherwise omit",
            },
            mentioned_song: {
              type: "string",
              description: "PRIESST song title if clearly identified, otherwise omit",
            },
            mentioned_artist: {
              type: "string",
              description: "Other artist name if a comparison is made, otherwise omit",
            },
            audience_signal: {
              type: "string",
              description: "Short phrase describing the audience segment this comment represents",
            },
            action_signal: {
              type: "string",
              description: "Short phrase describing what action this person is ready to take",
            },
          },
          required: [
            "comment_index",
            "category",
            "sentiment",
            "intensity",
            "confidence",
            "requires_human_review",
          ],
          additionalProperties: false,
        },
      },
    },
    required: ["classifications"],
    additionalProperties: false,
  },
};

// ── Index-based prompt builder (used by classifier.service.ts) ───────────────
//
// Each comment is labelled [N]. Claude must return a JSON array where every
// element carries the same "index" field so results map back to inputs without
// any fragile text matching.

export function buildClassificationPrompt(
  comments: Array<{
    index:          number;
    comment_text:   string;
    platform:       string | null;
    song_mentioned: string | null;
    username:       string | null;
  }>,
): string {
  const commentList = comments
    .map((c) => {
      const meta: string[] = [`platform=${c.platform ?? "unknown"}`];
      if (c.song_mentioned) meta.push(`song=${c.song_mentioned}`);
      if (c.username)       meta.push(`@${c.username}`);
      return `[${c.index}] ${meta.join(" ")} — ${c.comment_text}`;
    })
    .join("\n");

  return `${CLASSIFICATION_SYSTEM_PROMPT}

OUTPUT FORMAT — STRICT RULES:
1. Respond with ONLY a valid JSON array. No markdown, no explanation, no prose.
2. The array must have exactly ${comments.length} element(s), one per input comment.
3. Every element MUST include an "index" field matching the [N] label of its comment.
4. Do not omit any comment. Do not add comments that were not in the input.

Each element schema:
{
  "index":           <integer matching the [N] label>,
  "category":        <one of: ${CATEGORIES.join(" | ")}>,
  "sentiment":       <POSITIVE | NEUTRAL | NEGATIVE>,
  "intensity":       <HIGH | MEDIUM | LOW>,
  "quoted_lyric":    <string or null>,
  "mentioned_song":  <string or null>,
  "mentioned_artist": <string or null>,
  "audience_signal": <string or null>,
  "action_signal":   <string or null>
}

Comments to classify:
${commentList}`;
}
