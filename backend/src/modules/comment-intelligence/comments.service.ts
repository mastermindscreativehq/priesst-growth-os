import { supabase } from "../../config/supabase";
import {
  CommentRaw,
  CommentImportInput,
  CommentImportResult,
  CommentRawFilters,
  CommentStats,
} from "./comments.types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function requireSupabase() {
  if (!supabase) {
    throw new Error(
      "Supabase not configured — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY",
    );
  }
  return supabase;
}

function generateBatchId(): string {
  return `batch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ── POST /api/comments/import ─────────────────────────────────────────────────

export async function importComments(
  inputs: CommentImportInput[],
  batchId?: string,
): Promise<CommentImportResult> {
  const db = requireSupabase();

  if (inputs.length === 0) {
    return { imported: 0, skipped: 0, batchId: batchId ?? generateBatchId() };
  }

  const resolvedBatchId = batchId ?? generateBatchId();
  let skipped = 0;

  // Filter out rows missing required fields
  const valid = inputs.filter(c => {
    if (!c.platform || !c.comment_text?.trim()) {
      skipped++;
      return false;
    }
    return true;
  });

  if (valid.length === 0) {
    return { imported: 0, skipped, batchId: resolvedBatchId };
  }

  const rows = valid.map(c => ({
    platform:              c.platform,
    platform_post_id:      c.platform_post_id      ?? null,
    platform_comment_id:   c.platform_comment_id   ?? null,
    parent_comment_id:     c.parent_comment_id     ?? null,
    username:              c.username              ?? null,
    display_name:          c.display_name          ?? null,
    song_mentioned:        c.song_mentioned        ?? null,
    artist_mentioned:      c.artist_mentioned      ?? null,
    source_query:          c.source_query          ?? null,
    content_url:           c.content_url           ?? null,
    comment_text:          c.comment_text.trim(),
    like_count:            c.like_count            ?? 0,
    reply_count:           c.reply_count           ?? 0,
    comment_published_at:  c.comment_published_at  ?? null,
    batch_id:              resolvedBatchId,
    metadata:              c.metadata              ?? {},
    raw_payload:           c.raw_payload           ?? {},
  }));

  const { error } = await db.from("comments_raw").insert(rows);

  if (error) {
    console.error("[Comments] Import failed:", error.message);
    throw new Error(`Comment import failed: ${error.message}`);
  }

  console.log(`[Comments] Imported ${valid.length} comment(s) — batch ${resolvedBatchId}`);
  return { imported: valid.length, skipped, batchId: resolvedBatchId };
}

// ── GET /api/comments/raw ─────────────────────────────────────────────────────

export async function getRawComments(filters: CommentRawFilters = {}): Promise<CommentRaw[]> {
  const db      = requireSupabase();
  const limit   = Math.min(filters.limit ?? 100, 500);

  let query = db
    .from("comments_raw")
    .select("*")
    .order("scraped_at", { ascending: false })
    .limit(limit);

  if (filters.platform)           query = query.eq("platform",       filters.platform);
  if (filters.processed != null)  query = query.eq("processed",      filters.processed);
  if (filters.song)               query = query.eq("song_mentioned", filters.song);

  const { data, error } = await query;

  if (error) {
    console.error("[Comments] Raw fetch error:", error.message);
    throw new Error(`Failed to fetch comments: ${error.message}`);
  }

  return (data ?? []) as CommentRaw[];
}

// ── GET /api/comments/stats ───────────────────────────────────────────────────

export async function getCommentStats(): Promise<CommentStats> {
  const db = requireSupabase();

  const { data, error } = await db
    .from("comments_raw")
    .select("platform, song_mentioned, processed");

  if (error) {
    console.error("[Comments] Stats fetch error:", error.message);
    throw new Error(`Failed to fetch comment stats: ${error.message}`);
  }

  const rows             = data ?? [];
  const byPlatform:       Record<string, number> = {};
  const bySong:           Record<string, number> = {};
  let processedCount   = 0;
  let unprocessedCount = 0;

  for (const row of rows) {
    if (row.platform) {
      byPlatform[row.platform] = (byPlatform[row.platform] ?? 0) + 1;
    }
    if (row.song_mentioned) {
      bySong[row.song_mentioned] = (bySong[row.song_mentioned] ?? 0) + 1;
    }
    if (row.processed) processedCount++;
    else               unprocessedCount++;
  }

  return {
    totalRaw:         rows.length,
    processedCount,
    unprocessedCount,
    byPlatform,
    bySong,
  };
}
