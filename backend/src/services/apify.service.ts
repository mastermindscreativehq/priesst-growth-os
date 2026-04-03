/**
 * Apify YouTube comments scraper.
 *
 * Calls a configurable Apify actor (set via APIFY_YOUTUBE_ACTOR_ID) and
 * returns a normalized array of YouTube comment objects.
 *
 * Actor input supports both search-based and URL-based scraping.
 *
 * Installation:
 *   npm install apify-client
 */

import { ApifyClient } from "apify-client";
import { env } from "../config/env";

// ── Normalized output shape ───────────────────────────────────────────────────

export interface NormalizedYouTubeComment {
  platform:             "youtube";
  platform_comment_id:  string;
  platform_post_id:     string;
  username:             string;
  display_name:         string;
  comment_text:         string;
  like_count:           number;
  content_url:          string;
  published_at:         string | null;
  raw_payload:          Record<string, unknown>;
}

// ── Actor input shape ─────────────────────────────────────────────────────────

export interface YouTubeActorInput {
  search?:      string;        // search query (actor key may vary — see note below)
  startUrls?:   string[];      // YouTube video/channel URLs
  maxComments?: number;        // cap on total comments returned
}

// ── Raw item field aliases ─────────────────────────────────────────────────────
// Different Apify YouTube actors use different field names for the same data.
// This normalizer tries all known variants in priority order.

function pickString(item: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = item[k];
    if (v !== undefined && v !== null && String(v).trim()) {
      return String(v).trim();
    }
  }
  return "";
}

function pickNumber(item: Record<string, unknown>, ...keys: string[]): number {
  for (const k of keys) {
    const v = item[k];
    if (typeof v === "number" && !Number.isNaN(v)) return v;
    if (typeof v === "string" && v.trim()) {
      const n = Number(v);
      if (!Number.isNaN(n)) return n;
    }
  }
  return 0;
}

function normalizeItem(
  item: Record<string, unknown>,
  index: number,
  fallbackUrl?: string,
): NormalizedYouTubeComment | null {
  // Comment text — required; try all known field names in priority order
  const commentText = pickString(
    item,
    "comment", "text", "commentText", "content", "body", "message",
    "textDisplay", "textOriginal",
  );
  if (!commentText) {
    console.log("[ApifyDropReason] empty_comment_text", JSON.stringify(item, null, 2));
    return null;
  }

  // Comment ID
  const commentId = pickString(
    item,
    "id", "commentId", "cid", "comment_id", "replyId",
  ) || `apify_yt_${Date.now()}_${index}`;

  // Video ID (for building URL)
  const videoId = pickString(
    item,
    "videoId", "video_id", "postId", "videoID",
  );

  // Content URL — explicit URL fields first, then build from videoId, then fallback
  const contentUrl =
    pickString(item, "pageUrl", "videoUrl", "url", "videoLink", "postUrl") ||
    (videoId ? `https://www.youtube.com/watch?v=${videoId}` : "") ||
    fallbackUrl ||
    "";

  // Author identity
  const username = pickString(
    item,
    "author", "authorName", "authorHandle", "channelName", "ownerUsername",
    "authorChannelId", "authorId", "authorChannel", "channelId", "userId", "username",
  );
  const displayName = pickString(
    item,
    "authorDisplayName", "author", "authorName", "displayName", "name",
  ) || "unknown";

  // Like count
  const likeCount = pickNumber(item, "likes", "likeCount", "voteCount", "thumbsUp");

  // Published timestamp
  const publishedAt = pickString(
    item,
    "publishedAt", "publishDate", "timestamp", "createdAt", "date",
  ) || null;

  return {
    platform:            "youtube",
    platform_comment_id: commentId,
    platform_post_id:    videoId,
    username,
    display_name:        displayName,
    comment_text:        commentText,
    like_count:          likeCount,
    content_url:         contentUrl,
    published_at:        publishedAt,
    raw_payload:         item,
  };
}

// ── Apify client singleton ────────────────────────────────────────────────────

function getClient(): ApifyClient {
  if (!env.apifyToken) throw new Error("APIFY_API_TOKEN not set");
  return new ApifyClient({ token: env.apifyToken });
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Run the configured YouTube Apify actor and return normalized comments.
 *
 * The actor is identified by APIFY_YOUTUBE_ACTOR_ID (e.g. "streamers/youtube-scraper").
 *
 * Actor input notes:
 *   - `search`     maps to both `searchQuery` and `query` keys so it works across actors.
 *   - `startUrls`  is converted to the `[{ url }]` format most actors expect.
 *   - `maxComments` maps to both `maxComments` and `resultsLimit` for compatibility.
 *
 * @throws if APIFY_YOUTUBE_ACTOR_ID is not configured.
 * @throws if the Apify run fails or times out (waitSecs = 180 s).
 */
export async function scrapeYouTubeComments(
  input: YouTubeActorInput,
): Promise<NormalizedYouTubeComment[]> {
  const actorId = env.apifyYouTubeActorId;
  if (!actorId) {
    throw new Error(
      "APIFY_YOUTUBE_ACTOR_ID is not set.\n" +
      "Steps to enable:\n" +
      "  1. Find or deploy a YouTube comments actor on https://apify.com/store\n" +
      "  2. Set APIFY_YOUTUBE_ACTOR_ID=<owner/actor-name> in backend/.env\n" +
      "  3. Common actors: streamers/youtube-scraper, bernardo/youtube-comments-scraper",
    );
  }

  const client = getClient();

  // Build actor input — streamers/youtube-comments-scraper requires
  // either searchQueries (array) or startUrls (array of {url}) as input.
  const actorInput: Record<string, unknown> = {
    maxComments: input.maxComments ?? 50,
  };

  if (input.search) {
    actorInput.searchQueries = [input.search];
  }

  if (input.startUrls && input.startUrls.length > 0) {
    actorInput.startUrls = input.startUrls.map(url => ({ url }));
  }

  // Guard: actor will reject calls with neither searchQueries nor startUrls
  if (!actorInput.searchQueries && !actorInput.startUrls) {
    throw new Error(
      "[ApifyService] Cannot call actor — provide either a search query or startUrls",
    );
  }

  console.log("[ApifyPayload]", JSON.stringify(actorInput, null, 2));
  console.log(`[ApifyService] Calling actor "${actorId}" — search="${input.search ?? ""}" maxComments=${input.maxComments ?? 50}`);

  const run = await client.actor(actorId).call(actorInput, {
    waitSecs: 180,  // allow up to 3 min for the actor to finish
  });

  console.log(`[ApifyService] Actor run finished — runId=${run.id} status=${run.status} datasetId=${run.defaultDatasetId}`);

  if (run.status !== "SUCCEEDED") {
    throw new Error(`Apify actor run did not succeed — status: ${run.status} runId: ${run.id}`);
  }

  const { items } = await client.dataset(run.defaultDatasetId).listItems();

  console.log(`[ApifyService] Dataset fetched — ${items.length} raw item(s)`);
  if (items.length > 0) {
    console.log("[ApifyRawFirstItem]", JSON.stringify(items[0], null, 2));
  }

  const normalized: NormalizedYouTubeComment[] = [];
  let dropped = 0;

  for (let i = 0; i < items.length; i++) {
    const comment = normalizeItem(items[i] as Record<string, unknown>, i);
    if (comment) {
      normalized.push(comment);
    } else {
      dropped++;
    }
  }

  if (dropped > 0) {
    console.warn(`[ApifyService] Dropped ${dropped} item(s) with empty comment text`);
  }

  console.log(`[ApifyService] Normalized ${normalized.length} comment(s)`);
  return normalized;
}

// ── Direct-video mode ─────────────────────────────────────────────────────────

/**
 * Scrape YouTube comments from a specific video URL using startUrls only.
 * No searchQueries — deterministic ingestion matching Apify UI success payload.
 */
export async function scrapeYouTubeCommentsByUrl(
  videoUrl: string,
  maxComments: number = 100,
): Promise<NormalizedYouTubeComment[]> {
  const actorId = env.apifyYouTubeActorId;
  if (!actorId) {
    throw new Error("APIFY_YOUTUBE_ACTOR_ID is not set");
  }

  const client = getClient();

  const payload = {
    startUrls:   [{ url: videoUrl }],
    maxComments: maxComments || 100,
  };

  console.log("[ApifyPayload]", JSON.stringify(payload, null, 2));
  console.log(`[ApifyService] direct-video mode — actor="${actorId}" url="${videoUrl}" maxComments=${maxComments}`);

  const run = await client.actor(actorId).call(payload, { waitSecs: 180 });

  console.log(`[ApifyService] Run finished — runId=${run.id} status=${run.status} datasetId=${run.defaultDatasetId}`);

  if (run.status !== "SUCCEEDED") {
    throw new Error(`Apify actor did not succeed — status: ${run.status} runId: ${run.id}`);
  }

  const { items } = await client.dataset(run.defaultDatasetId).listItems();

  console.log(`[ApifyService] Dataset fetched — ${items.length} raw item(s)`);
  if (items.length > 0) {
    console.log("[ApifyRawFirstItem]", JSON.stringify(items[0], null, 2));
  }

  const normalized: NormalizedYouTubeComment[] = [];
  let dropped = 0;

  for (let i = 0; i < items.length; i++) {
    const raw = items[i] as Record<string, unknown>;
    const comment = normalizeItem(raw, i, videoUrl);
    if (comment) {
      // Guarantee content_url is always the source video URL
      if (!comment.content_url) comment.content_url = videoUrl;
      normalized.push(comment);
    } else {
      dropped++;
    }
  }

  if (dropped > 0) {
    console.warn(`[ApifyService] Dropped ${dropped} item(s) with empty comment text`);
  }

  console.log(`[ApifyService] Normalized ${normalized.length} comment(s)`);
  return normalized;
}
