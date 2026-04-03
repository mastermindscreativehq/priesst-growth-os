import Anthropic from "@anthropic-ai/sdk";
import { supabase } from "../../config/supabase";
import { env } from "../../config/env";
import { REPORT_SYSTEM_PROMPT, REPORT_TOOL } from "./report.prompt";
import type { GrowthReport, ReportContent } from "./comments.types";

const client = new Anthropic({ apiKey: env.anthropicApiKey });

// ── Data aggregation ──────────────────────────────────────────────────────────

interface WeekStats {
  weekStart:       string;
  weekEnd:         string;
  totalComments:   number;
  byCategory:      Record<string, number>;
  bySentiment:     Record<string, number>;
  bySong:          Record<string, number>;
  byPlatform:      Record<string, number>;
  topLyrics:       { lyric: string; count: number }[];
  topAudienceSignals: { signal: string; count: number }[];
  topComments:     { text: string; likes: number; platform: string }[];
}

async function aggregateWeek(weekStart: Date, weekEnd: Date): Promise<WeekStats> {
  if (!supabase) throw new Error("Supabase not configured");

  const { data, error } = await supabase
    .from("comments_classified")
    .select(`
      category, sentiment, quoted_lyric, mentioned_song, audience_signal,
      comments_raw ( platform, comment_text, like_count, scraped_at )
    `)
    .gte("classified_at", weekStart.toISOString())
    .lte("classified_at", weekEnd.toISOString());

  if (error) throw new Error(`Aggregation failed: ${error.message}`);

  const rows = data ?? [];

  const byCategory:  Record<string, number> = {};
  const bySentiment: Record<string, number> = {};
  const bySong:      Record<string, number> = {};
  const byPlatform:  Record<string, number> = {};
  const lyricCounts: Record<string, number> = {};
  const audienceCounts: Record<string, number> = {};
  const allComments: { text: string; likes: number; platform: string }[] = [];

  for (const row of rows) {
    const raw = (row as unknown as { comments_raw?: { platform?: string; comment_text?: string; like_count?: number } }).comments_raw;

    if (row.category)   byCategory[row.category]   = (byCategory[row.category]   ?? 0) + 1;
    if (row.sentiment)  bySentiment[row.sentiment]  = (bySentiment[row.sentiment] ?? 0) + 1;
    if (row.mentioned_song) bySong[row.mentioned_song] = (bySong[row.mentioned_song] ?? 0) + 1;
    if (raw?.platform)  byPlatform[raw.platform]    = (byPlatform[raw.platform]   ?? 0) + 1;

    if (row.quoted_lyric) {
      const key = row.quoted_lyric.trim().toLowerCase().slice(0, 80);
      lyricCounts[key] = (lyricCounts[key] ?? 0) + 1;
    }
    if (row.audience_signal) {
      audienceCounts[row.audience_signal] = (audienceCounts[row.audience_signal] ?? 0) + 1;
    }
    if (raw?.comment_text && raw.platform) {
      allComments.push({ text: raw.comment_text, likes: raw.like_count ?? 0, platform: raw.platform });
    }
  }

  const topLyrics = Object.entries(lyricCounts)
    .sort(([, a], [, b]) => b - a).slice(0, 5)
    .map(([lyric, count]) => ({ lyric, count }));

  const topAudienceSignals = Object.entries(audienceCounts)
    .sort(([, a], [, b]) => b - a).slice(0, 6)
    .map(([signal, count]) => ({ signal, count }));

  const topComments = allComments
    .sort((a, b) => b.likes - a.likes).slice(0, 5);

  return {
    weekStart:   weekStart.toISOString().split("T")[0]!,
    weekEnd:     weekEnd.toISOString().split("T")[0]!,
    totalComments: rows.length,
    byCategory,
    bySentiment,
    bySong,
    byPlatform,
    topLyrics,
    topAudienceSignals,
    topComments,
  };
}

// ── Build prompt context ──────────────────────────────────────────────────────

function buildContext(stats: WeekStats): string {
  const total = stats.totalComments;

  const categoryLines = Object.entries(stats.byCategory)
    .sort(([, a], [, b]) => b - a)
    .map(([cat, n]) => `  ${cat}: ${n} (${Math.round((n / total) * 100)}%)`)
    .join("\n");

  const sentimentLines = Object.entries(stats.bySentiment)
    .sort(([, a], [, b]) => b - a)
    .map(([s, n]) => `  ${s}: ${n}`)
    .join("  |  ");

  const songLines = Object.entries(stats.bySong)
    .sort(([, a], [, b]) => b - a)
    .map(([s, n]) => `  ${s}: ${n} mentions`)
    .join("\n");

  const platformLines = Object.entries(stats.byPlatform)
    .sort(([, a], [, b]) => b - a)
    .map(([p, n]) => `  ${p}: ${n}`)
    .join("  |  ");

  const lyricLines = stats.topLyrics.length
    ? stats.topLyrics.map((l, i) => `  ${i + 1}. "${l.lyric}" (×${l.count})`).join("\n")
    : "  none recorded";

  const audienceLines = stats.topAudienceSignals.length
    ? stats.topAudienceSignals.map(a => `  "${a.signal}" (${a.count})`).join("\n")
    : "  none recorded";

  const topCommentLines = stats.topComments.length
    ? stats.topComments.map((c, i) =>
        `  ${i + 1}. [${c.likes} likes, ${c.platform}] "${c.text.slice(0, 120)}${c.text.length > 120 ? "…" : ""}"`
      ).join("\n")
    : "  none";

  return `WEEK: ${stats.weekStart} to ${stats.weekEnd}
TOTAL CLASSIFIED COMMENTS: ${total}

CATEGORY BREAKDOWN:
${categoryLines || "  no data"}

SENTIMENT: ${sentimentLines || "no data"}

SONGS MENTIONED:
${songLines || "  none"}

PLATFORMS: ${platformLines || "none"}

TOP QUOTED LYRICS:
${lyricLines}

AUDIENCE SIGNALS:
${audienceLines}

TOP COMMENTS BY ENGAGEMENT:
${topCommentLines}`;
}

// ── Claude call ───────────────────────────────────────────────────────────────

async function callClaude(context: string): Promise<ReportContent["narrative"]> {
  const response = await client.messages.create({
    model:      "claude-sonnet-4-6",
    max_tokens: 2000,
    system: [
      {
        type:          "text",
        text:          REPORT_SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools:       [REPORT_TOOL],
    tool_choice: { type: "tool", name: "generate_weekly_report" },
    messages: [
      {
        role:    "user",
        content: `Generate a weekly fan intelligence report for PRIESST based on the following data:\n\n${context}`,
      },
    ],
  });

  const toolBlock = response.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
  );
  if (!toolBlock) throw new Error("No tool_use block in Claude response");

  return toolBlock.input as ReportContent["narrative"];
}

// ── Public: generate weekly report ───────────────────────────────────────────

export async function generateWeeklyReport(): Promise<GrowthReport> {
  if (!supabase) throw new Error("Supabase not configured");

  const weekEnd   = new Date();
  const weekStart = new Date(weekEnd);
  weekStart.setDate(weekStart.getDate() - 7);

  console.log(`[Report] Aggregating ${weekStart.toISOString().split("T")[0]} → ${weekEnd.toISOString().split("T")[0]}...`);

  const stats   = await aggregateWeek(weekStart, weekEnd);

  if (stats.totalComments === 0) {
    throw new Error("No classified comments found in the last 7 days. Import and classify comments first.");
  }

  console.log(`[Report] ${stats.totalComments} comments aggregated — calling Claude...`);

  const context  = buildContext(stats);
  const narrative = await callClaude(context);

  const reportJson: ReportContent = {
    ...(narrative as object),
    stats: {
      totalComments: stats.totalComments,
      byCategory:    stats.byCategory,
      bySentiment:   stats.bySentiment,
      bySong:        stats.bySong,
      byPlatform:    stats.byPlatform,
    },
  } as ReportContent;

  const { data, error } = await supabase
    .from("growth_reports")
    .insert({
      week_start:   stats.weekStart,
      week_end:     stats.weekEnd,
      report_json:  reportJson,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to store report: ${error.message}`);

  console.log(`[Report] Weekly report generated and stored (id: ${(data as { id: string }).id})`);
  return data as GrowthReport;
}

// ── Public: list reports ──────────────────────────────────────────────────────

export async function getReports(limit = 10): Promise<GrowthReport[]> {
  if (!supabase) throw new Error("Supabase not configured");

  const { data, error } = await supabase
    .from("growth_reports")
    .select("*")
    .order("generated_at", { ascending: false })
    .limit(Math.min(limit, 50));

  if (error) throw new Error(`Failed to fetch reports: ${error.message}`);
  return (data ?? []) as GrowthReport[];
}
