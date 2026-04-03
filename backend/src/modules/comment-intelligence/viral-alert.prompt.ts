/**
 * Viral alert assessment prompt and tool schema.
 *
 * Detection is algorithmic (thresholds applied in viral-alert.service.ts).
 * Claude receives pre-computed candidates and assesses each one:
 * confidence, narrative headline, description, and recommended action.
 *
 * Model: Haiku — runs frequently, pattern assessment not strategic synthesis.
 */
import Anthropic from "@anthropic-ai/sdk";

export const ALERT_TYPES = [
  "LYRIC_SPIKE",         // sudden surge in lyric quotations
  "DISCOVERY_WAVE",      // many first-time listener comments in short window
  "EMOTIONAL_STORM",     // cluster of high-intensity emotional reactions
  "TAGGING_SURGE",       // many share/tag/recommend comments
  "INFLUENCER_SIGNAL",   // very high engagement on a single comment
  "CROSS_PLATFORM_BLEED",// same pattern appearing across 3+ platforms simultaneously
  "NEGATIVE_SPIKE",      // criticism comments clustering unusually
] as const;

export type AlertType = typeof ALERT_TYPES[number];

export const VIRAL_ALERT_SYSTEM_PROMPT = `You are the viral signal monitor for PRIESST, a Nigerian Afropop / street-spiritual rap artist (Abuja). Songs: KURIMA, 11:11, AKONUCHE, FAMILY. Audience: Nigerian youth and diaspora.

You receive algorithmically detected alert candidates from a scan of recent social media comments. Each candidate includes the alert type, evidence data, and raw counts.

YOUR TASK:
For each candidate, produce:
1. confidence: how sure you are this is a real signal, not noise (low/medium/high)
2. headline: a short, specific headline that tells PRIESST what is happening (not just the category name)
3. description: 1-2 sentences explaining the signal and why it matters
4. recommendation: the single most important thing PRIESST or his team should do in response — right now

CONFIDENCE GUIDELINES:
- high: clear pattern, multiple data points, consistent evidence
- medium: pattern exists but could be coincidence or small sample
- low: weak signal, flag for awareness not urgency

SPECIFICITY: Use the actual song names, platform names, and evidence from the data. Do not write generic music marketing advice.

NEGATIVE_SPIKE: Only mark high confidence if criticism is about a structural issue (production, repetition, tone). General hate comments are medium or low.

INFLUENCER_SIGNAL: High confidence if like_count is 10× the average for the window. Medium if just above threshold.`;

export const VIRAL_ALERT_TOOL: Anthropic.Tool = {
  name: "assess_viral_alerts",
  description: "Assess a list of algorithmically-detected viral alert candidates for PRIESST's music.",
  input_schema: {
    type: "object" as const,
    properties: {
      assessments: {
        type: "array",
        description: "One assessment per candidate. candidate_index must match the [N] in the input.",
        items: {
          type: "object" as const,
          properties: {
            candidate_index: {
              type: "integer",
              description: "Zero-based index matching the [N] prefix in the candidate list",
            },
            confidence: {
              type: "string",
              enum: ["low", "medium", "high"],
            },
            headline: {
              type: "string",
              description: "Short, specific headline. Max 100 chars. Names the actual song/platform where relevant.",
            },
            description: {
              type: "string",
              description: "1-2 sentences explaining what is happening and why it matters for PRIESST's growth.",
            },
            recommendation: {
              type: "string",
              description: "One concrete action to take now. Specific. Under 100 chars.",
            },
          },
          required: ["candidate_index", "confidence", "headline", "description", "recommendation"],
          additionalProperties: false,
        },
      },
    },
    required: ["assessments"],
    additionalProperties: false,
  },
};
