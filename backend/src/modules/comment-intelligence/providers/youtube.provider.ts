/**
 * YouTube comment provider — uses YouTube Data API v3.
 *
 * Requires YOUTUBE_API_KEY in .env.
 * Free quota: 10,000 units/day (search = 100 units, commentThreads.list = 1 unit).
 *
 * Two capabilities beyond the base CommentProvider interface:
 *   discoverVideos()          — search YT for PRIESST-related uploads
 *   fetchCommentsByVideoIds() — pull comments from a set of video IDs
 *
 * ingest() runs both steps sequentially (full-run mode).
 */

import { env } from "../../../config/env";
import type {
  CommentProvider,
  IngestOptions,
  ScrapedComment,
  YouTubeProvider,
  YouTubeVideoResult,
} from "./types";

// ── Discovery queries — PRIESST content universe ──────────────────────────────

export const PRIESST_DISCOVERY_QUERIES = [
  "PRIESST",
  "PRIESST KURIMA",
  "PRIESST Akonuche",
  "PRIESST 11:11",
  "PRIESST FAMILY",
  "PRIESST Puff Puff Pass",
  "KURIMA PRIESST lyrics",
  "PRIESST reaction",
  "PRIESST lyric video",
];

// ── Song / artist mapping ─────────────────────────────────────────────────────

const SONG_QUERY_MAP: Record<string, string> = {
  kurima:          "KURIMA",
  "11:11":         "11:11",
  "1111":          "11:11",
  akonuche:        "Akonuche",
  family:          "FAMILY",
  "puff puff":     "Puff Puff Pass",
  "puff-puff":     "Puff Puff Pass",
  puffpuff:        "Puff Puff Pass",
  priesst:         "PRIESST",
};

const ARTIST_QUERY_MAP: Record<string, string> = {
  priesst:   "PRIESST",
  akonuche:  "Akonuche",
};

function resolveSong(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const [key, song] of Object.entries(SONG_QUERY_MAP)) {
    if (lower.includes(key)) return song;
  }
  return undefined;
}

function resolveArtist(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const [key, artist] of Object.entries(ARTIST_QUERY_MAP)) {
    if (lower.includes(key)) return artist;
  }
  return undefined;
}

// ── YouTube API base ──────────────────────────────────────────────────────────

const YT_BASE = "https://www.googleapis.com/youtube/v3";

function requireApiKey(): string {
  if (!env.youtubeApiKey) {
    throw new Error(
      "YouTube API key not configured.\n" +
      "Steps to enable:\n" +
      "  1. Go to https://console.cloud.google.com/\n" +
      "  2. Create a project → enable 'YouTube Data API v3'\n" +
      "  3. Create an API key under Credentials\n" +
      "  4. Set YOUTUBE_API_KEY=<your-key> in backend/.env",
    );
  }
  return env.youtubeApiKey;
}

// ── YouTube API shapes ────────────────────────────────────────────────────────

interface YTSearchItem {
  id?:      { videoId?: string };
  snippet?: {
    title?:        string;
    channelTitle?: string;
    publishedAt?:  string;
    description?:  string;
  };
}

interface YTSearchResponse {
  items?: YTSearchItem[];
  nextPageToken?: string;
}

interface YTCommentSnippet {
  textDisplay?:          string;
  textOriginal?:         string;
  authorDisplayName?:    string;
  authorChannelId?:      { value?: string };
  likeCount?:            number;
  publishedAt?:          string;
  updatedAt?:            string;
}

interface YTCommentThread {
  id?:      string;
  snippet?: {
    videoId?:          string;
    topLevelComment?:  {
      id?:      string;
      snippet?: YTCommentSnippet;
    };
    totalReplyCount?:  number;
  };
}

interface YTCommentThreadsResponse {
  items?:          YTCommentThread[];
  nextPageToken?:  string;
}

// ── Step 1: Discover videos ───────────────────────────────────────────────────

async function searchVideos(
  query:       string,
  apiKey:      string,
  maxResults:  number = 10,
): Promise<YTSearchItem[]> {
  const params = new URLSearchParams({
    part:       "snippet",
    q:          query,
    type:       "video",
    key:        apiKey,
    maxResults: String(Math.min(maxResults, 50)),
    order:      "relevance",
  });

  const res  = await fetch(`${YT_BASE}/search?${params}`);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`YouTube search failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const data  = (await res.json()) as YTSearchResponse;
  return data.items ?? [];
}

// ── Step 2: Fetch comments for a video ───────────────────────────────────────

async function fetchVideoComments(
  videoId:    string,
  apiKey:     string,
  maxResults: number = 100,
): Promise<YTCommentThread[]> {
  const params = new URLSearchParams({
    part:            "snippet",
    videoId,
    key:             apiKey,
    maxResults:      String(Math.min(maxResults, 100)),
    order:           "relevance",
    textFormat:      "plainText",
  });

  const res = await fetch(`${YT_BASE}/commentThreads?${params}`);

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // Comments disabled on this video — not a fatal error
    if (res.status === 403 || res.status === 400) {
      console.warn(`[YouTube] Comments unavailable for video ${videoId}: ${body.slice(0, 150)}`);
      return [];
    }
    throw new Error(`YouTube commentThreads failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as YTCommentThreadsResponse;
  return data.items ?? [];
}

// ── Normalise YT thread → ScrapedComment ─────────────────────────────────────

function normaliseThread(
  thread:      YTCommentThread,
  videoId:     string,
  sourceQuery: string,
): ScrapedComment | null {
  const top     = thread.snippet?.topLevelComment;
  const snippet = top?.snippet;
  const text    = (snippet?.textOriginal ?? snippet?.textDisplay ?? "").trim();

  if (!text) return null;

  const scrapedAt = new Date().toISOString();
  const videoUrl  = `https://www.youtube.com/watch?v=${videoId}`;

  return {
    platform:              "youtube",
    platform_post_id:      videoId,
    platform_comment_id:   top?.id,
    parent_comment_id:     undefined,
    username:              snippet?.authorChannelId?.value,
    display_name:          snippet?.authorDisplayName,
    comment_text:          text,
    like_count:            snippet?.likeCount ?? 0,
    reply_count:           thread.snippet?.totalReplyCount ?? 0,
    post_url:              videoUrl,
    song_mentioned:        resolveSong(sourceQuery) ?? resolveSong(text),
    artist_mentioned:      resolveArtist(sourceQuery) ?? resolveArtist(text),
    source_query:          sourceQuery,
    scraped_at:            scrapedAt,
    comment_published_at:  snippet?.publishedAt,
    metadata:              {},
    raw_payload:           thread as unknown as Record<string, unknown>,
  };
}

// ── Exported provider ─────────────────────────────────────────────────────────

export const youtubeProvider: YouTubeProvider = {
  name: "youtube",

  // ── Discover relevant PRIESST videos ───────────────────────────────────────

  async discoverVideos(
    queries:      string[] = PRIESST_DISCOVERY_QUERIES,
    maxPerQuery:  number   = 10,
  ): Promise<YouTubeVideoResult[]> {
    const apiKey = requireApiKey();

    console.log(`[YouTube] Discovering videos for ${queries.length} quer(ies), max ${maxPerQuery} each`);

    const seen    = new Set<string>();
    const results: YouTubeVideoResult[] = [];

    for (const query of queries) {
      try {
        const items = await searchVideos(query, apiKey, maxPerQuery);

        for (const item of items) {
          const videoId = item.id?.videoId;
          if (!videoId || seen.has(videoId)) continue;
          seen.add(videoId);

          results.push({
            videoId,
            title:        item.snippet?.title        ?? "",
            channelTitle: item.snippet?.channelTitle ?? "",
            publishedAt:  item.snippet?.publishedAt  ?? "",
            url:          `https://www.youtube.com/watch?v=${videoId}`,
            query,
          });
        }

        console.log(`[YouTube] query="${query}" → ${items.length} videos`);
      } catch (err) {
        console.warn(`[YouTube] Discovery failed for query "${query}":`, err instanceof Error ? err.message : err);
      }
    }

    console.log(`[YouTube] Discovered ${results.length} unique video(s)`);
    return results;
  },

  // ── Fetch comments from a list of video IDs ────────────────────────────────

  async fetchCommentsByVideoIds(
    videoIds:    string[],
    limit:       number,
    sourceQuery: string = "PRIESST",
  ): Promise<ScrapedComment[]> {
    const apiKey = requireApiKey();

    if (videoIds.length === 0) return [];

    const perVideo      = Math.max(1, Math.ceil(limit / videoIds.length));
    const allComments:  ScrapedComment[] = [];

    for (const videoId of videoIds) {
      if (allComments.length >= limit) break;

      try {
        const threads = await fetchVideoComments(videoId, apiKey, Math.min(perVideo, 100));

        for (const thread of threads) {
          if (allComments.length >= limit) break;
          const comment = normaliseThread(thread, videoId, sourceQuery);
          if (comment) allComments.push(comment);
        }

        console.log(`[YouTube] video=${videoId} → ${threads.length} thread(s)`);
      } catch (err) {
        console.warn(`[YouTube] Comment fetch failed for ${videoId}:`, err instanceof Error ? err.message : err);
      }
    }

    console.log(`[YouTube] Total comments fetched: ${allComments.length}`);
    return allComments;
  },

  // ── Full ingest: discover → fetch comments ─────────────────────────────────

  async ingest(options: IngestOptions): Promise<ScrapedComment[]> {
    const queries    = PRIESST_DISCOVERY_QUERIES;
    const maxPerQ    = Math.max(3, Math.ceil(options.limit / (queries.length * 20)));

    const videos     = await youtubeProvider.discoverVideos(queries, maxPerQ);
    const videoIds   = videos.map(v => v.videoId);

    return youtubeProvider.fetchCommentsByVideoIds(videoIds, options.limit, options.query);
  },
};
