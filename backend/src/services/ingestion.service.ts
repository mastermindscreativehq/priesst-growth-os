/**
 * YouTube Apify ingestion service.
 *
 * Orchestrates: scrape → deduplicate → per-row insert → report.
 *
 * Design principles:
 *   - One insert per row so a single DB error never aborts the whole batch.
 *   - Application-layer deduplication before any DB writes (cheaper than relying
 *     solely on unique-constraint errors).
 *   - DB-level duplicate key violations (code 23505) are silently counted as
 *     skipped rather than failed — they are expected on re-runs.
 *   - All failures are logged with the comment ID for traceability.
 */

import { supabase } from "../config/supabase";
import { scrapeYouTubeComments, scrapeYouTubeCommentsByUrl } from "./apify.service";
import type { NormalizedYouTubeComment } from "./apify.service";

// ── Result type ───────────────────────────────────────────────────────────────

export interface ApifyIngestResult {
  fetched:  number;   // comments returned by Apify actor
  inserted: number;   // new rows written to comments_raw
  skipped:  number;   // duplicates (pre-check + constraint violations)
  failed:   number;   // rows that errored for non-duplicate reasons
  batchId:  string;
}

// ── Deduplication ─────────────────────────────────────────────────────────────

async function getExistingCommentIds(ids: string[]): Promise<Set<string>> {
  if (!supabase || ids.length === 0) return new Set();

  const { data, error } = await supabase
    .from("comments_raw")
    .select("platform_comment_id")
    .eq("platform", "youtube")
    .in("platform_comment_id", ids);

  if (error) {
    // Non-fatal — log and continue (worst case we attempt duplicate inserts)
    console.warn("[ApifyIngest] Dedup query failed:", error.message);
    return new Set();
  }

  return new Set((data ?? []).map(r => r.platform_comment_id as string));
}

// ── Single-row insert with error isolation ────────────────────────────────────

async function insertComment(
  comment: NormalizedYouTubeComment,
  batchId: string,
): Promise<"inserted" | "skipped" | "failed"> {
  if (!supabase) {
    console.error("[ApifyIngest] Supabase client not configured");
    return "failed";
  }

  const { error } = await supabase.from("comments_raw").insert({
    platform:            "youtube",
    platform_comment_id: comment.platform_comment_id || null,
    platform_post_id:    comment.platform_post_id    || null,
    username:            comment.username             || null,
    display_name:        comment.display_name         || null,
    comment_text:        comment.comment_text,
    like_count:          comment.like_count,
    content_url:         comment.content_url          || null,
    comment_published_at: comment.published_at        || null,
    processed:           false,
    batch_id:            batchId,
    raw_payload:         comment.raw_payload,
    metadata:            {},
  });

  if (!error) return "inserted";

  // 23505 = unique_violation — expected on re-runs, treat as skipped
  if (error.code === "23505") return "skipped";

  console.error(
    `[ApifyIngest] Insert failed for comment ${comment.platform_comment_id}: [${error.code}] ${error.message}`,
  );
  return "failed";
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Scrape YouTube comments via Apify and persist new ones to comments_raw.
 *
 * @param query       Search query forwarded to the Apify actor.
 * @param maxComments Max comments to request from the actor (default 100).
 */
export async function ingestYouTubeFromApify(
  query:       string,
  maxComments: number = 100,
): Promise<ApifyIngestResult> {
  const batchId = `apify_yt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  console.log(
    `[ApifyIngest] Starting — query="${query}" maxComments=${maxComments} batch=${batchId}`,
  );

  // ── Step 1: Scrape ────────────────────────────────────────────────────────
  let comments: NormalizedYouTubeComment[];
  try {
    comments = await scrapeYouTubeComments({ search: query, maxComments });
  } catch (err) {
    console.error("[ApifyIngest] Scrape failed:", (err as Error).message);
    throw err;  // surface to caller so the BullMQ job is marked as failed
  }

  const fetched = comments.length;
  console.log(`[ApifyIngest] Fetched ${fetched} comment(s) from Apify`);

  if (fetched === 0) {
    console.log("[ApifyIngest] No comments returned — nothing to insert");
    return { fetched: 0, inserted: 0, skipped: 0, failed: 0, batchId };
  }

  // ── Step 2: Application-layer deduplication ──────────────────────────────
  const commentsWithId    = comments.filter(c => c.platform_comment_id);
  const commentsWithoutId = comments.filter(c => !c.platform_comment_id);

  const existingIds = await getExistingCommentIds(
    commentsWithId.map(c => c.platform_comment_id),
  );

  const freshWithId    = commentsWithId.filter(c => !existingIds.has(c.platform_comment_id));
  const preSkipped     = commentsWithId.length - freshWithId.length;
  const toInsert       = [...freshWithId, ...commentsWithoutId];

  console.log(
    `[ApifyIngest] Deduplication — ` +
    `total=${fetched} preSkipped=${preSkipped} toInsert=${toInsert.length}`,
  );

  // ── Step 3: Per-row insert ───────────────────────────────────────────────
  let inserted = 0;
  let skipped  = preSkipped;   // start from pre-check count
  let failed   = 0;

  for (const comment of toInsert) {
    const outcome = await insertComment(comment, batchId);
    if      (outcome === "inserted") inserted++;
    else if (outcome === "skipped")  skipped++;
    else                             failed++;
  }

  // ── Step 4: Report ───────────────────────────────────────────────────────
  console.log(
    `[ApifyIngest] Complete — ` +
    `fetched=${fetched} inserted=${inserted} skipped=${skipped} failed=${failed} batch=${batchId}`,
  );

  return { fetched, inserted, skipped, failed, batchId };
}

// ── Direct-video ingestion ────────────────────────────────────────────────────

/**
 * Scrape comments from a specific YouTube video URL and persist new ones.
 * Uses startUrls-only Apify payload — no searchQueries.
 *
 * @param videoUrl    Full YouTube video URL.
 * @param maxComments Max comments to request (default 100).
 */
export async function ingestYouTubeFromApifyVideo(
  videoUrl:    string,
  maxComments: number = 100,
): Promise<ApifyIngestResult> {
  const batchId = `apify_vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  console.log(
    `[ApifyIngest/Video] Starting — url="${videoUrl}" maxComments=${maxComments} batch=${batchId}`,
  );

  // ── Step 1: Scrape ────────────────────────────────────────────────────────
  let comments: NormalizedYouTubeComment[];
  try {
    comments = await scrapeYouTubeCommentsByUrl(videoUrl, maxComments);
  } catch (err) {
    console.error("[ApifyIngest/Video] Scrape failed:", (err as Error).message);
    throw err;
  }

  const fetched = comments.length;
  console.log(`[ApifyIngest/Video] Fetched ${fetched} comment(s) from Apify`);

  if (fetched === 0) {
    console.log("[ApifyIngest/Video] No comments returned — nothing to insert");
    return { fetched: 0, inserted: 0, skipped: 0, failed: 0, batchId };
  }

  // ── Step 2: Application-layer deduplication ──────────────────────────────
  const commentsWithId    = comments.filter(c => c.platform_comment_id);
  const commentsWithoutId = comments.filter(c => !c.platform_comment_id);

  const existingIds = await getExistingCommentIds(
    commentsWithId.map(c => c.platform_comment_id),
  );

  const freshWithId = commentsWithId.filter(c => !existingIds.has(c.platform_comment_id));
  const preSkipped  = commentsWithId.length - freshWithId.length;
  const toInsert    = [...freshWithId, ...commentsWithoutId];

  console.log(
    `[ApifyIngest/Video] Deduplication — ` +
    `total=${fetched} preSkipped=${preSkipped} toInsert=${toInsert.length}`,
  );

  // ── Step 3: Per-row insert ───────────────────────────────────────────────
  let inserted = 0;
  let skipped  = preSkipped;
  let failed   = 0;

  for (const comment of toInsert) {
    const outcome = await insertComment(comment, batchId);
    if      (outcome === "inserted") inserted++;
    else if (outcome === "skipped")  skipped++;
    else                             failed++;
  }

  console.log(
    `[ApifyIngest/Video] Complete — ` +
    `fetched=${fetched} inserted=${inserted} skipped=${skipped} failed=${failed} batch=${batchId}`,
  );

  return { fetched, inserted, skipped, failed, batchId };
}
