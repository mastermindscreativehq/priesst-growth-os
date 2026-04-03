import Anthropic from "@anthropic-ai/sdk";
import { env } from "../../config/env";
import { artistProfile } from "../../config/artist.profile";
import { ProcessedSignal } from "../signal-intelligence/signal.types";
import { ContentRecommendation, VideoConcept, PlatformStrategy } from "./content.types";

// ── Anthropic client ──────────────────────────────────────────────────────────
const client = new Anthropic({ apiKey: env.anthropicApiKey });

// ── Cache ─────────────────────────────────────────────────────────────────────
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
let cache: { data: ContentRecommendation[]; at: number } | null = null;

// ── Tool schema for structured output ────────────────────────────────────────
const CONTENT_TOOL: Anthropic.Tool = {
  name: "generate_content_recommendation",
  description: "Generate a ready-to-execute, PRIESST-specific content recommendation",
  input_schema: {
    type: "object" as const,
    properties: {

      hook: {
        type: "string",
        description:
          "The first 3-second hook — verbal or visual. Must feel native to PRIESST's voice: " +
          "raw, real, story-led. Not a generic hype line.",
      },

      videoConcept: {
        type: "object" as const,
        properties: {
          scene: {
            type: "string",
            description:
              "Concrete, filmable scene description. Specific enough that PRIESST can shoot " +
              "it today. Name the location, the light, the action.",
          },
          visualStyle: {
            type: "string",
            description:
              "Visual direction: how it looks, how it moves, what the edit feels like. " +
              "Match PRIESST's aesthetic — cinematic, raw, unpolished where it counts.",
          },
          mood: {
            type: "string",
            description: "Emotional tone of the video — what should the viewer feel in their chest?",
          },
        },
        required: ["scene", "visualStyle", "mood"],
        additionalProperties: false,
      },

      caption: {
        type: "string",
        description:
          "Platform caption — under 150 characters, no hashtags. " +
          "Must read like PRIESST wrote it himself: personal, direct, real. " +
          "Reference the song or a lyric where natural.",
      },

      hashtags: {
        type: "array",
        items: { type: "string" },
        description:
          "5–8 targeted hashtags without the # symbol. Mix: genre tags, Nigerian culture tags, " +
          "mood tags. Include at least one song-specific tag.",
      },

      platformStrategy: {
        type: "object" as const,
        properties: {
          priority: {
            type: "array",
            items: { type: "string" },
            description: "Platforms in order of priority for this specific content",
          },
          bestTime: {
            type: "string",
            description: "Optimal posting window (e.g. '7–9 PM WAT')",
          },
          format: {
            type: "string",
            description:
              "Content format — TikTok short / Instagram reel / Instagram caption + photo / " +
              "Twitter thread / Twitter quote post",
          },
        },
        required: ["priority", "bestTime", "format"],
        additionalProperties: false,
      },

      suggestedSong: {
        type: "string",
        description:
          "Which PRIESST song to attach to this content. Choose the best fit from active catalog: " +
          "KURIMA (hustle, grind, street survival), 11:11 (faith, prayer, hope), " +
          "Akonuche (family, love, gratitude, home).",
        enum: ["KURIMA", "11:11", "Akonuche"],
      },

      emotionalAngle: {
        type: "string",
        description:
          "The core emotional angle of this content — which authentic human experience does it tap? " +
          "Must be one PRIESST owns genuinely.",
        enum: ["pain", "struggle", "faith", "gratitude", "family", "street"],
      },

      whyItFits: {
        type: "string",
        description:
          "One specific, honest sentence explaining why this trend or signal fits PRIESST's story " +
          "and his Nigerian audience right now. Do not be generic. Reference his sound, his audience, " +
          "or his active project by name.",
      },

      cta: {
        type: "string",
        description:
          "A natural, personal call-to-action — not corporate. Examples: " +
          "'drop a comment if you felt this', " +
          "'stream KURIMA if you've been through it', " +
          "'this one's for everyone who prayed at 11:11'. " +
          "Under 80 characters. No exclamation points.",
      },

    },
    required: [
      "hook", "videoConcept", "caption", "hashtags",
      "platformStrategy", "suggestedSong", "emotionalAngle", "whyItFits", "cta",
    ],
    additionalProperties: false,
  },
};

// ── System prompt ─────────────────────────────────────────────────────────────
// Stable across all parallel calls — cached by Anthropic after first write.
const activeSongList = artistProfile.songCatalog
  .filter((s) => s.push)
  .map((s) => `  • ${s.title} — themes: ${s.themes.slice(0, 4).join(", ")}`)
  .join("\n");

const SYSTEM_PROMPT = `You are PRIESST's personal content strategist — the only person who understands his music deeply enough to turn a trending signal into an authentic piece of content.

WHO PRIESST IS:
${artistProfile.name} is a Nigerian street-spiritual artist from Lagos. His sound is ${artistProfile.genre.join(" / ")} — ${artistProfile.subStyle}.
His music lives at the intersection of raw street life and deep emotional storytelling.
He speaks FROM the street, not ABOUT the street. He does not chase trends. He uses them to tell his real story.

HIS AUDIENCE:
${artistProfile.audienceType}
They connect through shared struggle and shared belief. They respect realness above everything.

HIS VOICE:
${artistProfile.contentStyle}
Never generic. Never corporate. Always personal. Always grounded in a real moment.

ACTIVE SONGS TO PUSH:
${activeSongList}

PLATFORM APPROACH:
- TikTok: Raw storytelling clips — one location, minimal cuts, let the story carry it
- Instagram Reels: Emotional + cinematic — feeling over polish
- Instagram Caption: Short, raw, quotable — reads like a journal entry
- Twitter/X: Unfiltered thoughts, one-liners, lyric drops, community questions

YOUR RULES:
1. Every recommendation names a specific song (KURIMA, 11:11, or Akonuche) — matched to the emotional angle
2. Every recommendation has a clear emotional angle: pain / struggle / faith / gratitude / family / street
3. The CTA must feel like PRIESST speaking directly — never marketing copy
4. The hook must earn attention in 3 seconds without betraying PRIESST's voice
5. Never recommend pure dance content, party content, or trend-chasing without a story angle
6. whyItFits must be specific — reference the actual signal, the audience, or the project
7. Always call the generate_content_recommendation tool`;

// ── Capture CTA builder (post-process — no Claude schema change needed) ──────
// Generates a fan-capture CTA that matches the song and emotional angle.
// Uses TELEGRAM_BOT_USERNAME from env; gracefully returns null link if not set.

const CAPTURE_MESSAGES: Record<string, string> = {
  KURIMA:
    "Comment KURIMA below or join PRIESST Circle on Telegram for the full EP story.",
  "11:11":
    "Send 11:11 on Telegram if this one feels too real.",
  Akonuche:
    "Tap the Telegram link if Akonuche reminded you of someone.",
};

const CAPTURE_OBJECTIVES: Record<string, string> = {
  KURIMA:
    "Build the KURIMA listener community — fans who connect through the hustle narrative.",
  "11:11":
    "Grow the faith-aware listener base around 11:11 — prayer, trust, breakthrough.",
  Akonuche:
    "Capture fans who lead with loyalty and family — the Akonuche listener.",
};

function buildCaptureCTA(
  song:  string,
  angle: string
): { captureCTA: import("./content.types").CaptureCTA; suggestedCaptureKeyword: string; captureObjective: string } {
  const keyword    = song.toLowerCase().replace(/[^a-z0-9]/g, "");
  const telegramLink = env.telegramBotUsername
    ? `https://t.me/${env.telegramBotUsername}?start=${keyword}`
    : null;

  return {
    captureCTA: {
      type:         "telegram",
      keyword,
      message:      CAPTURE_MESSAGES[song] ?? `Join PRIESST Circle on Telegram — real stories, real music.`,
      telegramLink,
    },
    suggestedCaptureKeyword: song.toUpperCase(),
    captureObjective:        CAPTURE_OBJECTIVES[song] ?? `Build PRIESST's loyal fanbase through the ${angle} angle.`,
  };
}

// ── Single signal → recommendation via Claude ─────────────────────────────────

async function callClaude(signal: ProcessedSignal): Promise<ContentRecommendation> {
  const userMessage =
    `Trending signal for ${artistProfile.name}:

Platform:             ${signal.platform}
Keyword:              #${signal.keyword}
Hook extracted:       "${signal.hook}"
Detected emotion:     ${signal.emotion}
Detected topic:       ${signal.topic}
Emotional angle:      ${signal.emotionalAngle}
Profile relevance:    ${signal.profileRelevance}/100
Final score:          ${signal.finalScore}
Caption context:      "${signal.cleanedCaption.slice(0, 250)}"

Generate a content recommendation ${artistProfile.name} can execute this week.
Match the emotional angle (${signal.emotionalAngle}) to the right song.
Be specific. Be real. This is not a template.`;

  const response = await client.messages.create({
    model: "claude-opus-4-6",
    max_tokens: 1200,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: [CONTENT_TOOL],
    tool_choice: { type: "tool", name: "generate_content_recommendation" },
    messages: [{ role: "user", content: userMessage }],
  });

  const toolBlock = response.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === "tool_use"
  );
  if (!toolBlock) throw new Error("No tool call in response");

  const input = toolBlock.input as {
    hook:                 string;
    videoConcept:         VideoConcept;
    caption:              string;
    hashtags:             string[];
    platformStrategy:     PlatformStrategy;
    suggestedSong:        string;
    emotionalAngle:       string;
    whyItFits:            string;
    cta:                  string;
  };

  const capture = buildCaptureCTA(input.suggestedSong, input.emotionalAngle);

  return {
    signalId:              signal.id,
    hook:                  input.hook,
    videoConcept:          input.videoConcept,
    caption:               input.caption,
    hashtags:              input.hashtags,
    platformStrategy:      input.platformStrategy,
    suggestedSong:         input.suggestedSong,
    emotionalAngle:        input.emotionalAngle,
    whyItFits:             input.whyItFits,
    cta:                   input.cta,
    profileRelevanceScore: signal.profileRelevance,
    ...capture,
  };
}

// ── Template fallback (when Claude is unavailable) ────────────────────────────
// PRIESST-specific — not generic. Matches song to emotional angle.

function templateFallback(signal: ProcessedSignal): ContentRecommendation {
  const angle  = signal.emotionalAngle;
  const hook   = signal.hook || `#${signal.keyword}`;

  // Song selection: route by emotional angle
  const songByAngle: Record<string, string> = {
    pain:      "KURIMA",
    struggle:  "KURIMA",
    faith:     "11:11",
    gratitude: "Akonuche",
    family:    "Akonuche",
    street:    "KURIMA",
  };
  const song = songByAngle[angle] ?? "KURIMA";

  // Scene templates: PRIESST-specific, not generic
  const scenes: Record<string, string> = {
    pain:
      "Single uncut take — PRIESST sitting down, low light, looking directly at camera. " +
      "No intro. Open with the line. Let the silence hold before the music kicks in.",
    struggle:
      "B-roll of the grind: late night, phone screen, notebook. Cut to PRIESST in a " +
      "sparse room — just him and the beat. Real, not staged.",
    faith:
      "Night scene — window light, city in the background. PRIESST alone, eyes closed " +
      "briefly, then looks up. The music enters softly. No performance, just presence.",
    gratitude:
      "Side-by-side or voiceover moment — then versus now. Let the song carry the emotion. " +
      "PRIESST speaks directly to camera at the end.",
    family:
      "Home footage or a tribute moment. Raw, unpolished. PRIESST in the background " +
      "or reflected in glass. Akonuche plays underneath.",
    street:
      "Lagos street level — real location, natural light, real people. PRIESST walking, " +
      "not performing. The energy is the content.",
  };

  const captions: Record<string, string> = {
    pain:      `some things you carry until you make a song out of them. ${song}.`,
    struggle:  `didn't start with resources. started with reasons. ${song} out now.`,
    faith:     `if you've ever prayed at 11:11, this is for you.`,
    gratitude: `everything i come from made me everything i am. Akonuche.`,
    family:    `some people don't need a reason to show up for you. that's family.`,
    street:    `Lagos raised me different. KURIMA is that story.`,
  };

  const ctas: Record<string, string> = {
    pain:      `stream ${song} if this hit different`,
    struggle:  `drop a comment if you're still in the process`,
    faith:     `this one's for everyone who prayed and kept going`,
    gratitude: `tag someone who stayed when things were hard`,
    family:    `for everyone who has a person like this in their corner`,
    street:    `stream ${song} — built from the ground`,
  };

  const whyFits: Record<string, string> = {
    pain:
      `This signal taps into raw emotional vulnerability — the exact space ${artistProfile.name} ` +
      `occupies with his music. His Lagos audience connects through shared pain before they connect through anything else.`,
    struggle:
      `The hustle narrative hits directly at ${artistProfile.name}'s core — KURIMA is the soundtrack ` +
      `to the come-up story every Nigerian youth is living.`,
    faith:
      `Faith content from a real place outperforms generic motivation for ${artistProfile.name}'s ` +
      `audience. 11:11 was built for this moment.`,
    gratitude:
      `Gratitude content that's rooted in struggle resonates deeply with ${artistProfile.name}'s ` +
      `fanbase — they've been watching him build. Akonuche gives that journey a soundtrack.`,
    family:
      `Family loyalty is a deep thread in Nigerian youth culture. Akonuche lives in that space ` +
      `authentically — this is not a forced tie-in.`,
    street:
      `Street-level authenticity is ${artistProfile.name}'s foundation. This signal aligns with ` +
      `the same raw Lagos energy that KURIMA channels.`,
  };

  return {
    signalId:   signal.id,
    hook,
    videoConcept: {
      scene:       scenes[angle]       ?? scenes["struggle"],
      visualStyle: "Cinematic and raw — real locations, minimal production, maximum emotion",
      mood:        angle,
    },
    caption:               captions[angle]  ?? captions["struggle"],
    hashtags:              [signal.keyword, "PRIESST", song.replace(/[^a-z0-9]/gi, ""), "afropop", "afrosounds", "NaijaMusic", "LagosMusic"],
    platformStrategy: {
      priority: artistProfile.targetPlatforms,
      bestTime: "7–9 PM WAT",
      format:   signal.platform === "tiktok" ? "TikTok short" : "Instagram reel",
    },
    suggestedSong:         song,
    emotionalAngle:        angle,
    whyItFits:             whyFits[angle]   ?? whyFits["struggle"],
    cta:                   ctas[angle]      ?? ctas["struggle"],
    profileRelevanceScore: signal.profileRelevance,
    ...buildCaptureCTA(song, angle),
  };
}

// ── Public API ─────────────────────────────────────────────────────────────────

export async function generateRecommendations(
  signals: ProcessedSignal[]
): Promise<ContentRecommendation[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    console.log("[Content] Serving from cache");
    return cache.data;
  }

  if (!env.anthropicApiKey) {
    console.warn("[Content] No ANTHROPIC_API_KEY — using PRIESST templates");
    return signals.map(templateFallback);
  }

  console.log(`[Content] Generating ${signals.length} PRIESST-specific recommendations via Claude...`);

  const results = await Promise.allSettled(signals.map(callClaude));

  const recommendations = results.map((result, i) => {
    if (result.status === "fulfilled") return result.value;
    const signal = signals[i]!;
    console.warn(`[Content] Claude failed for ${signal.id}:`, (result.reason as Error).message);
    return templateFallback(signal);
  });

  cache = { data: recommendations, at: Date.now() };
  console.log(`[Content] Done — ${recommendations.length} recommendations ready`);

  return recommendations;
}
