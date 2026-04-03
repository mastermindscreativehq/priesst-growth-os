/**
 * Weekly growth report prompt and tool schema.
 *
 * Claude receives pre-aggregated stats (not raw comments) — keeps token count
 * bounded regardless of comment volume, and gives Claude the summary-level
 * patterns that matter for a strategic report.
 *
 * Model: Sonnet — report is generated once per week, quality matters.
 */
import Anthropic from "@anthropic-ai/sdk";

export const REPORT_SYSTEM_PROMPT = `You are PRIESST's personal growth intelligence analyst.

PRIESST is a Nigerian Afropop / street-spiritual rap artist from Abuja. His core themes: faith tension, family loyalty, hustle, survival, identity, pain. His active songs: KURIMA (hustle/street), 11:11 (faith/prayer), AKONUCHE (family/gratitude), FAMILY (loyalty/protection). His audience: Nigerian youth and diaspora who connect through shared struggle and belief.

YOUR ROLE:
You receive a week of classified social media comment data. Your job is to produce a weekly fan intelligence report — not a summary, an intelligence brief. Tell PRIESST what the data MEANS for his growth, not just what the numbers say.

WHAT MAKES A GOOD REPORT:
1. The headline should be a specific, memorable statement — not "Good week for engagement". Example: "KURIMA's hustle narrative is becoming a daily ritual for your core fans."
2. The top insight must be something PRIESST could act on within 48 hours
3. Song performance analysis should name specific songs and what the comment patterns tell us about listener relationship
4. Action items must be concrete and time-bounded — not "post more content"
5. The weekly narrative should read like an intelligence briefing — facts, implications, and what to do

CRITICAL FLAG RULES:
- Only raise a criticalFlag if the criticism pattern reveals something structurally wrong (production, repetitive content, tone disconnect) — not isolated hate
- If criticism is < 5% of comments and non-specific, do not raise a flag
- If raised, the flag must name the specific pattern and the recommended response

TONE: Direct, analytical, real. This is for a serious artist building a fanbase, not a brand dashboard.`;

export const REPORT_TOOL: Anthropic.Tool = {
  name: "generate_weekly_report",
  description: "Generate a structured weekly fan intelligence report for PRIESST based on classified comment data.",
  input_schema: {
    type: "object" as const,
    properties: {
      headline: {
        type: "string",
        description: "One specific, memorable sentence capturing the most important thing about this week. Max 120 chars.",
      },
      topInsight: {
        type: "string",
        description: "The single most actionable insight from this week's data. What should PRIESST do about it in the next 48 hours?",
      },
      audienceMoment: {
        type: "string",
        description: "What this week's data reveals about who PRIESST's audience is and how they're connecting. 2-3 sentences.",
      },
      songPerformance: {
        type: "string",
        description: "How each active song is performing in the comments this week — which is resonating most, what the listener relationship looks like, what the data suggests about next push. 3-4 sentences.",
      },
      criticalFlag: {
        type: "string",
        description: "A specific criticism or negative pattern that needs attention. Only include if the signal is strong and actionable. Null/omit if no flag warranted.",
      },
      actionItems: {
        type: "array",
        items: { type: "string" },
        description: "3 to 5 concrete action items PRIESST should take based on this week's data. Each item must be specific and time-bounded.",
        minItems: 3,
        maxItems: 5,
      },
      weeklyNarrative: {
        type: "string",
        description: "A 2-3 paragraph intelligence narrative of the week — what happened, what it means, and what comes next. Written for PRIESST directly. Factual but human.",
      },
    },
    required: [
      "headline",
      "topInsight",
      "audienceMoment",
      "songPerformance",
      "actionItems",
      "weeklyNarrative",
    ],
    additionalProperties: false,
  },
};
