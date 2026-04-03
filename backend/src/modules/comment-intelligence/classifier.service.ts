import Anthropic from "@anthropic-ai/sdk";
import { env } from "../../config/env";
import { supabase } from "../../config/supabase";
import { buildClassificationPrompt } from "./classification.prompt";
import { processFanSignals } from "../fan-identity/fan-identity.service";

// ── Types ────────────────────────────────────────────────────────────────────

type RawCommentRow = {
  id:             string;
  platform:       string | null;
  song_mentioned: string | null;
  comment_text:   string | null;
  username?:      string | null;
  processed:      boolean | null;
};

/** Shape of one item in Claude's JSON response (index-based, no original_text) */
type IndexedClassification = {
  index:           number;
  category:        string;
  sentiment:       string;
  intensity:       string;
  quoted_lyric:    string | null;
  mentioned_song:  string | null;
  mentioned_artist: string | null;
  audience_signal: string | null;
  action_signal:   string | null;
};

type ClassifyResult = {
  processed:  number;
  classified: number;
  failed:     number;
  skipped:    number;
};

// ── Constants ─────────────────────────────────────────────────────────────────

const DEFAULT_MODEL = env.anthropicModel;
const BATCH_SIZE    = 10;

const VALID_CATEGORIES = new Set([
  "EMOTIONAL_REACTION",
  "IDENTITY_RELATABILITY",
  "DISCOVERY",
  "SHARE_RECOMMENDATION",
  "LYRIC_QUOTATION",
  "COMPARISON",
  "GROWTH_HYPE",
  "CRITICISM",
  "SPAM_IRRELEVANT",
]);

const VALID_SENTIMENTS = new Set(["POSITIVE", "NEUTRAL", "NEGATIVE"]);
const VALID_INTENSITIES = new Set(["HIGH", "MEDIUM", "LOW"]);

// ── Text normalizer ───────────────────────────────────────────────────────────

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'")   // curly/smart apostrophes → straight
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')   // curly quotes → straight
    .replace(/\s+/g, " ")                                        // collapse whitespace
    .trim();
}

// ── Infrastructure ────────────────────────────────────────────────────────────

function db() {
  if (!supabase) throw new Error("Supabase not configured — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  return supabase;
}

function getAnthropicClient(): Anthropic {
  if (!env.anthropicApiKey) throw new Error("ANTHROPIC_API_KEY is missing in backend/.env");
  return new Anthropic({ apiKey: env.anthropicApiKey });
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

// ── Claude response extraction ────────────────────────────────────────────────

function extractText(response: Anthropic.Messages.Message): string {
  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  if (!text) {
    throw new Error(
      `Claude returned no text. stop_reason=${response.stop_reason} ` +
      `blocks=[${response.content.map(b => b.type).join(",")}]`,
    );
  }
  return text;
}

function extractJsonString(raw: string): string {
  const t = raw.trim();

  if ((t.startsWith("[") && t.endsWith("]")) || (t.startsWith("{") && t.endsWith("}"))) {
    return t;
  }

  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();

  const arr = t.match(/\[[\s\S]*\]/);
  if (arr) return arr[0];

  const obj = t.match(/\{[\s\S]*\}/);
  if (obj) return obj[0];

  throw new Error("Could not extract JSON from Claude response");
}

// ── Index-based response parser ───────────────────────────────────────────────

function parseIndexedResponse(rawText: string): Map<number, IndexedClassification> {
  const jsonStr = extractJsonString(rawText);
  const parsed  = JSON.parse(jsonStr);

  let items: unknown[];
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (Array.isArray((parsed as any)?.classifications)) {
    items = (parsed as any).classifications;
  } else if (Array.isArray((parsed as any)?.comments)) {
    items = (parsed as any).comments;
  } else {
    throw new Error(`Unexpected JSON shape: ${JSON.stringify(parsed).slice(0, 200)}`);
  }

  const map = new Map<number, IndexedClassification>();

  for (const raw of items) {
    const item = raw as any;
    if (!item || typeof item !== "object") continue;

    const idx = Number(item.index ?? item.i ?? item.id);
    if (!Number.isInteger(idx) || idx < 0) {
      console.warn("[Classifier/parse] Skipping item with invalid index:", JSON.stringify(item).slice(0, 200));
      continue;
    }

    const category  = String(item.category  ?? "").trim().toUpperCase();
    const sentiment = String(item.sentiment  ?? "").trim().toUpperCase();
    const intensity = String(item.intensity  ?? "").trim().toUpperCase();

    if (!VALID_CATEGORIES.has(category)) {
      console.warn(`[Classifier/parse] index=${idx} invalid category="${item.category}"`);
      continue;
    }
    if (!VALID_SENTIMENTS.has(sentiment)) {
      console.warn(`[Classifier/parse] index=${idx} invalid sentiment="${item.sentiment}"`);
      continue;
    }
    if (!VALID_INTENSITIES.has(intensity)) {
      console.warn(`[Classifier/parse] index=${idx} invalid intensity="${item.intensity}"`);
      continue;
    }

    map.set(idx, {
      index:           idx,
      category,
      sentiment,
      intensity,
      quoted_lyric:    item.quoted_lyric    ? String(item.quoted_lyric).trim()    : null,
      mentioned_song:  item.mentioned_song  ? String(item.mentioned_song).trim()  : null,
      mentioned_artist: item.mentioned_artist ? String(item.mentioned_artist).trim() : null,
      audience_signal: item.audience_signal ? String(item.audience_signal).trim() : null,
      action_signal:   item.action_signal   ? String(item.action_signal).trim()   : null,
    });
  }

  return map;
}

// ── DB fetch ──────────────────────────────────────────────────────────────────

async function fetchPendingComments(limit: number): Promise<RawCommentRow[]> {
  const { data, error } = await db()
    .from("comments_raw")
    .select("id, platform, song_mentioned, comment_text, username, processed")
    .eq("processed", false)
    .not("comment_text", "is", null)
    .order("scraped_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to fetch pending comments: ${error.message}`);
  return (data ?? []) as RawCommentRow[];
}

// ── Fallback row builder ──────────────────────────────────────────────────────

function fallbackRow(raw: RawCommentRow, reason: string, debugPayload: unknown = null) {
  return {
    raw_comment_id:        raw.id,
    category:              "SPAM_IRRELEVANT",
    sentiment:             "NEUTRAL",
    intensity:             "LOW",
    quoted_lyric:          null,
    mentioned_song:        raw.song_mentioned ?? null,
    mentioned_artist:      null,
    audience_signal:       null,
    action_signal:         null,
    requires_human_review: true,
    classification_json:   { error: reason, debug: debugPayload },
    classified_at:         new Date().toISOString(),
  };
}

// ── Persist batch ─────────────────────────────────────────────────────────────

async function saveBatchResults(
  rawBatch:     RawCommentRow[],
  indexMap:     Map<number, IndexedClassification>,
  rawClaudeText: string,
): Promise<{ classifiedCount: number; failedCount: number }> {
  const rowsToInsert: Record<string, unknown>[] = [];
  let classifiedCount = 0;
  let failedCount     = 0;

  for (let i = 0; i < rawBatch.length; i++) {
    const raw  = rawBatch[i];
    const item = indexMap.get(i);

    if (item) {
      rowsToInsert.push({
        raw_comment_id:  raw.id,
        category:        item.category,
        sentiment:       item.sentiment,
        intensity:       item.intensity,
        quoted_lyric:    item.quoted_lyric,
        mentioned_song:  item.mentioned_song ?? raw.song_mentioned ?? null,
        mentioned_artist: item.mentioned_artist,
        audience_signal: item.audience_signal,
        action_signal:   item.action_signal,
        classified_at:   new Date().toISOString(),
      });
      classifiedCount += 1;

    } else {
      // Index missing from Claude's response — insert fallback + log full context
      failedCount += 1;

      console.error(
        `\n[Classifier/FAIL] ─────────────────────────────────────────────────\n` +
        `  index      : ${i}\n` +
        `  id         : ${raw.id}\n` +
        `  platform   : ${raw.platform ?? "(none)"}\n` +
        `  comment    : ${JSON.stringify((raw.comment_text ?? "").slice(0, 120))}\n` +
        `  reason     : index ${i} absent from Claude response\n` +
        `  present    : [${[...indexMap.keys()].join(", ")}]\n` +
        `  raw_response (first 800 chars):\n${rawClaudeText.slice(0, 800)}\n` +
        `────────────────────────────────────────────────────────────────────\n`,
      );

      rowsToInsert.push(fallbackRow(raw, "index_missing_from_response", {
        index:        i,
        present:      [...indexMap.keys()],
        raw_response: rawClaudeText.slice(0, 2000),
      }));
    }
  }

  const { error: insertErr } = await db().from("comments_classified").insert(rowsToInsert);
  if (insertErr) throw new Error(`DB insert failed: ${insertErr.message} | ${insertErr.details}`);

  const ids = rawBatch.map(r => r.id);
  const { error: updateErr } = await db().from("comments_raw").update({ processed: true }).in("id", ids);
  if (updateErr) throw new Error(`Processed flag update failed: ${updateErr.message}`);

  return { classifiedCount, failedCount };
}

// ── Claude call ───────────────────────────────────────────────────────────────

async function classifyOneBatch(
  client:   Anthropic,
  rawBatch: RawCommentRow[],
): Promise<{ classifiedCount: number; failedCount: number }> {
  const payload = rawBatch.map((row, i) => ({
    index:          i,
    comment_text:   normalizeText(row.comment_text ?? ""),
    platform:       row.platform,
    song_mentioned: row.song_mentioned,
    username:       row.username ?? null,
  }));

  console.log(`[Classifier/batch] Sending ${rawBatch.length} comment(s) to ${DEFAULT_MODEL}`);

  const prompt = buildClassificationPrompt(payload);

  const response = await client.messages.create({
    model:       DEFAULT_MODEL,
    max_tokens:  4000,
    temperature: 0,
    messages: [{ role: "user", content: prompt }],
  });

  let rawText: string;
  try {
    rawText = extractText(response);
  } catch (err) {
    console.error(`[Classifier/FAIL] No text from Claude: ${(err as Error).message}`);
    // Store fallback rows for the whole batch and mark processed
    const rows = rawBatch.map(r => fallbackRow(r, "claude_no_text", { stop_reason: response.stop_reason }));
    await db().from("comments_classified").insert(rows);
    await db().from("comments_raw").update({ processed: true }).in("id", rawBatch.map(r => r.id));
    return { classifiedCount: 0, failedCount: rawBatch.length };
  }

  console.log(`[Classifier/parse] RAW response (${rawText.length} chars):\n${rawText}`);

  let indexMap: Map<number, IndexedClassification>;
  try {
    indexMap = parseIndexedResponse(rawText);
  } catch (parseErr) {
    console.error(
      `[Classifier/FAIL] JSON parse failed: ${(parseErr as Error).message}\n` +
      `  raw_text: ${rawText.slice(0, 2000)}`,
    );
    const rows = rawBatch.map(r => fallbackRow(r, "json_parse_failed", { raw_response: rawText.slice(0, 2000) }));
    await db().from("comments_classified").insert(rows);
    await db().from("comments_raw").update({ processed: true }).in("id", rawBatch.map(r => r.id));
    return { classifiedCount: 0, failedCount: rawBatch.length };
  }

  console.log(`[Classifier/parse] Parsed ${indexMap.size}/${rawBatch.length} valid index(es): [${[...indexMap.keys()].join(", ")}]`);

  return saveBatchResults(rawBatch, indexMap, rawText);
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function classifyPendingComments(limit = 50): Promise<ClassifyResult> {
  const safeLimit = Math.max(1, Math.min(limit, 200));

  const client  = getAnthropicClient();
  const pending = await fetchPendingComments(safeLimit);

  if (!pending.length) {
    return { processed: 0, classified: 0, failed: 0, skipped: 0 };
  }

  const batches = chunkArray(pending, BATCH_SIZE);
  let totalClassified = 0;
  let totalFailed     = 0;

  for (const batch of batches) {
    try {
      const { classifiedCount, failedCount } = await classifyOneBatch(client, batch);
      totalClassified += classifiedCount;
      totalFailed     += failedCount;
    } catch (err) {
      // Unexpected error (network, DB) — log and continue so other batches run
      console.error("[Classifier] Unexpected batch error:", (err as Error).message);
      totalFailed += batch.length;
    }
  }

  console.log(`[Classifier] Done — classified=${totalClassified}, fallback/review=${totalFailed}, total=${pending.length}`);

  // Build fan profiles and signals from this classification batch
  try {
    await processFanSignals(pending.map(r => r.id));
  } catch (err) {
    console.error("[Classifier] Fan identity processing failed (non-fatal):", (err as Error).message);
  }

  return {
    processed:  pending.length,
    classified: totalClassified,
    failed:     totalFailed,
    skipped:    0,
  };
}

/** Alias used by classifier.controller.ts */
export const classifyUnprocessed = classifyPendingComments;

// ── Query exports ─────────────────────────────────────────────────────────────

import type {
  CommentClassified,
  ClassifiedCommentFilters,
  CommentInsights,
} from "./comments.types";

export async function getClassifiedComments(
  filters: ClassifiedCommentFilters = {},
): Promise<CommentClassified[]> {
  const limit = Math.min(filters.limit ?? 100, 500);

  let query = db()
    .from("comments_classified")
    .select(`*, comments_raw (platform, username, display_name, song_mentioned, comment_text, like_count, scraped_at)`)
    .order("classified_at", { ascending: false })
    .limit(limit);

  if (filters.category)  query = query.eq("category",  filters.category);
  if (filters.sentiment) query = query.eq("sentiment", filters.sentiment);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch classified comments: ${error.message}`);

  let rows = (data ?? []) as CommentClassified[];

  if (filters.platform) {
    rows = rows.filter(r => (r as any).comments_raw?.platform === filters.platform);
  }
  if (filters.song) {
    rows = rows.filter(r => {
      const raw = (r as any).comments_raw;
      return raw?.song_mentioned === filters.song || r.mentioned_song === filters.song;
    });
  }
  return rows;
}

export async function getCommentInsights(): Promise<CommentInsights> {
  const { data, error } = await db()
    .from("comments_classified")
    .select(`category, sentiment, quoted_lyric, mentioned_song, audience_signal, comments_raw (platform)`);

  if (error) throw new Error(`Failed to fetch insights: ${error.message}`);

  const rows  = data ?? [];
  const total = rows.length;

  if (total === 0) {
    return {
      topCategories: [], topSongsMentioned: [], topQuotedLyrics: [],
      topDiscoveryPlatforms: [], topAudienceSignals: [],
      criticismCount: 0, hypeCount: 0, totalClassified: 0,
    };
  }

  const catCounts:      Record<string, number> = {};
  const songCounts:     Record<string, number> = {};
  const lyricCounts:    Record<string, number> = {};
  const platformCounts: Record<string, number> = {};
  const audienceCounts: Record<string, number> = {};

  for (const row of rows) {
    if (row.category)       catCounts[row.category]          = (catCounts[row.category]          ?? 0) + 1;
    if (row.mentioned_song) songCounts[row.mentioned_song]   = (songCounts[row.mentioned_song]   ?? 0) + 1;
    if (row.quoted_lyric) {
      const key = row.quoted_lyric.trim().toLowerCase().slice(0, 80);
      lyricCounts[key] = (lyricCounts[key] ?? 0) + 1;
    }
    if (row.category === "DISCOVERY") {
      const p = (row as any).comments_raw?.platform;
      if (p) platformCounts[p] = (platformCounts[p] ?? 0) + 1;
    }
    if (row.audience_signal) audienceCounts[row.audience_signal] = (audienceCounts[row.audience_signal] ?? 0) + 1;
  }

  function topN(counts: Record<string, number>, n: number, key: string) {
    return Object.entries(counts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, n)
      .map(([v, count]) => ({ [key]: v, count }));
  }

  return {
    topCategories: Object.entries(catCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 9)
      .map(([category, count]) => ({ category, count, percentage: Math.round((count / total) * 100) })),
    topSongsMentioned:     topN(songCounts,     5, "song")     as { song: string; count: number }[],
    topQuotedLyrics:       topN(lyricCounts,    5, "lyric")    as { lyric: string; count: number }[],
    topDiscoveryPlatforms: topN(platformCounts, 5, "platform") as { platform: string; count: number }[],
    topAudienceSignals:    topN(audienceCounts, 8, "signal")   as { signal: string; count: number }[],
    criticismCount:  catCounts["CRITICISM"]   ?? 0,
    hypeCount:       catCounts["GROWTH_HYPE"] ?? 0,
    totalClassified: total,
  };
}
