/**
 * Comment ingest service — provider-agnostic layer between scrapers and DB.
 *
 * Responsibilities:
 *  - Deduplicate against existing platform_comment_id values
 *  - Normalise ScrapedComment → CommentImportInput
 *  - Delegate persistence to importComments()
 */
import { supabase } from "../../config/supabase";
import { tiktokProvider } from "./providers/tiktok.provider";
import { youtubeProvider, PRIESST_DISCOVERY_QUERIES } from "./providers/youtube.provider";
import type { ScrapedComment, IngestOptions, YouTubeVideoResult } from "./providers/types";
import { importComments } from "./comments.service";
import type { CommentImportInput, CommentImportResult } from "./comments.types";

// ── Deduplication ─────────────────────────────────────────────────────────────

async function existingCommentIds(
  platform: string,
  ids:      string[],
): Promise<Set<string>> {
  if (!supabase || ids.length === 0) return new Set();

  const { data } = await supabase
    .from("comments_raw")
    .select("platform_comment_id")
    .eq("platform", platform)
    .in("platform_comment_id", ids);

  return new Set((data ?? []).map(r => r.platform_comment_id as string));
}

// ── Normalise ScrapedComment → CommentImportInput ─────────────────────────────

function normalise(c: ScrapedComment): CommentImportInput {
  return {
    platform:              c.platform,
    platform_post_id:      c.platform_post_id,
    platform_comment_id:   c.platform_comment_id,
    parent_comment_id:     c.parent_comment_id,
    username:              c.username,
    display_name:          c.display_name,
    song_mentioned:        c.song_mentioned,
    artist_mentioned:      c.artist_mentioned,
    source_query:          c.source_query,
    content_url:           c.post_url,
    comment_text:          c.comment_text,
    like_count:            c.like_count,
    reply_count:           c.reply_count,
    comment_published_at:  c.comment_published_at,
    metadata:              c.metadata,
    raw_payload:           c.raw_payload,
  };
}

// ── Core ingest pipeline ──────────────────────────────────────────────────────

async function ingestScraped(
  comments: ScrapedComment[],
  batchId?: string,
): Promise<CommentImportResult & { scraped: number }> {
  const scraped = comments.length;

  if (scraped === 0) {
    const bid = batchId ?? `batch_${Date.now()}`;
    return { scraped: 0, imported: 0, skipped: 0, batchId: bid };
  }

  // Deduplication — only for comments that have a platform_comment_id
  const withId    = comments.filter(c => c.platform_comment_id);
  const withoutId = comments.filter(c => !c.platform_comment_id);

  const knownIds = withId.length
    ? await existingCommentIds(
        comments[0].platform,
        withId.map(c => c.platform_comment_id as string),
      )
    : new Set<string>();

  const fresh = [
    ...withId.filter(c => !knownIds.has(c.platform_comment_id as string)),
    ...withoutId,   // no ID → can't dedup, import anyway
  ];

  const dupeCount = withId.length - (fresh.length - withoutId.length);

  if (fresh.length === 0) {
    const bid = batchId ?? `batch_${Date.now()}`;
    console.log(`[Ingest] All ${scraped} comment(s) already exist — skipping`);
    return { scraped, imported: 0, skipped: dupeCount, batchId: bid };
  }

  const inputs   = fresh.map(normalise);
  const result   = await importComments(inputs, batchId);

  return {
    scraped,
    imported: result.imported,
    skipped:  result.skipped + dupeCount,
    batchId:  result.batchId,
  };
}

// ── Public: TikTok ingest ─────────────────────────────────────────────────────

export interface TikTokIngestResult extends CommentImportResult {
  scraped:  number;
  platform: "tiktok";
  query:    string;
}

export async function ingestTikTok(
  options: IngestOptions,
): Promise<TikTokIngestResult> {
  console.log(`[Ingest/TikTok] Starting: query="${options.query}" limit=${options.limit}`);

  const scraped = await tiktokProvider.ingest(options);
  const result  = await ingestScraped(scraped);

  console.log(
    `[Ingest/TikTok] Done — scraped=${result.scraped} imported=${result.imported} skipped=${result.skipped}`,
  );

  return { ...result, platform: "tiktok", query: options.query };
}

// ── Public: YouTube — discover videos ────────────────────────────────────────

export interface YouTubeDiscoverResult {
  platform: "youtube";
  videos:   YouTubeVideoResult[];
  count:    number;
}

export async function ingestYouTubeDiscover(
  queries:     string[] = PRIESST_DISCOVERY_QUERIES,
  maxPerQuery: number   = 10,
): Promise<YouTubeDiscoverResult> {
  console.log(`[Ingest/YouTube] Discovering: ${queries.length} quer(ies)`);

  const videos = await youtubeProvider.discoverVideos(queries, maxPerQuery);

  console.log(`[Ingest/YouTube] Discovered ${videos.length} video(s)`);

  return { platform: "youtube", videos, count: videos.length };
}

// ── Public: YouTube — fetch & store comments by video IDs ────────────────────

export interface YouTubeCommentsResult extends CommentImportResult {
  scraped:    number;
  platform:   "youtube";
  videoCount: number;
}

export async function ingestYouTubeComments(
  videoIds:    string[],
  limit:       number  = 200,
  sourceQuery: string  = "PRIESST",
): Promise<YouTubeCommentsResult> {
  console.log(`[Ingest/YouTube] Fetching comments for ${videoIds.length} video(s)`);

  const scraped = await youtubeProvider.fetchCommentsByVideoIds(videoIds, limit, sourceQuery);
  const result  = await ingestScraped(scraped);

  console.log(
    `[Ingest/YouTube] Done — scraped=${result.scraped} imported=${result.imported} skipped=${result.skipped}`,
  );

  return { ...result, platform: "youtube", videoCount: videoIds.length };
}

// ── Public: YouTube — full run (discover + fetch + store) ────────────────────

export interface YouTubeFullRunResult extends CommentImportResult {
  scraped:    number;
  platform:   "youtube";
  videoCount: number;
  videos:     YouTubeVideoResult[];
}

export async function ingestYouTubeFullRun(
  queries:     string[] = PRIESST_DISCOVERY_QUERIES,
  limit:       number   = 200,
  maxPerQuery: number   = 10,
): Promise<YouTubeFullRunResult> {
  console.log(`[Ingest/YouTube] Full run: ${queries.length} quer(ies), limit=${limit}`);

  // Step 1: discover
  const videos = await youtubeProvider.discoverVideos(queries, maxPerQuery);

  if (videos.length === 0) {
    const bid = `batch_${Date.now()}`;
    console.log("[Ingest/YouTube] No videos discovered — aborting");
    return { platform: "youtube", scraped: 0, imported: 0, skipped: 0, batchId: bid, videoCount: 0, videos: [] };
  }

  // Step 2: fetch + store comments — use per-video composite query (query + title)
  // so resolveSong() can match against both the search term and the video title.
  const perVideo   = Math.max(1, Math.ceil(limit / videos.length));
  const allScraped: ScrapedComment[] = [];

  for (const video of videos) {
    if (allScraped.length >= limit) break;
    const compositeQuery = `${video.query} ${video.title}`;
    const batch = await youtubeProvider.fetchCommentsByVideoIds(
      [video.videoId],
      Math.min(perVideo, limit - allScraped.length),
      compositeQuery,
    );
    allScraped.push(...batch);
  }

  const result = await ingestScraped(allScraped);

  console.log(
    `[Ingest/YouTube] Full run done — videos=${videos.length} scraped=${result.scraped} imported=${result.imported} skipped=${result.skipped}`,
  );

  return { ...result, platform: "youtube", videoCount: videos.length, videos };
}
