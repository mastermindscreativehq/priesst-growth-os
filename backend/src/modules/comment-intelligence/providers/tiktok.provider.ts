/**
 * TikTok comment provider — two strategies:
 *
 * Primary (Apify): two-step pipeline
 *   1. clockworks/tiktok-scraper   — find post URLs matching the query
 *   2. clockworks/tiktok-comments-scraper — pull comments from those posts
 *
 * Fallback (Playwright): stub that throws with setup instructions.
 *   Activate by unsetting APIFY_API_TOKEN.
 */
import { env } from "../../../config/env";
import type { CommentProvider, IngestOptions, ScrapedComment } from "./types";

// ── Song mapping ───────────────────────────────────────────────────────────────
// Maps normalised search-query substrings → canonical song_mentioned value.
// Used so every scraped comment is tagged to the right release.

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

function resolveSong(query: string): string | undefined {
  const lower = query.toLowerCase();
  for (const [key, song] of Object.entries(SONG_QUERY_MAP)) {
    if (lower.includes(key)) return song;
  }
  return undefined;
}

// ── Apify helpers ─────────────────────────────────────────────────────────────

const APIFY_BASE = "https://api.apify.com/v2";

async function apifyRunSync<T>(
  actorId:  string,
  input:    Record<string, unknown>,
  timeoutS: number = 120,
): Promise<T[]> {
  const url =
    `${APIFY_BASE}/acts/${actorId}/run-sync-get-dataset-items` +
    `?token=${env.apifyToken}&timeout=${timeoutS}&memory=512`;

  const res = await fetch(url, {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body:    JSON.stringify(input),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Apify ${actorId} failed (${res.status}): ${body.slice(0, 200)}`);
  }

  return res.json() as Promise<T[]>;
}

// ── Post scraper result shape ─────────────────────────────────────────────────

interface ApifyPost {
  id?:            string;
  webVideoUrl?:   string;
  videoUrl?:      string;
  shareUrl?:      string;
  text?:          string;
  createTime?:    number;   // unix seconds
  authorMeta?:    { name?: string; nickName?: string };
  musicMeta?:     { musicName?: string };
  diggCount?:     number;
  commentCount?:  number;
}

// ── Comment scraper result shape ──────────────────────────────────────────────

interface ApifyComment {
  id?:          string;
  text?:        string;
  diggCount?:   number;
  replyCount?:  number;
  createTime?:  number;
  uniqueId?:    string;   // username
  nickname?:    string;   // display name
  authorId?:    string;
  postUrl?:     string;   // injected below when iterating per-post
}

// ── Step 1: get post URLs ─────────────────────────────────────────────────────

async function fetchPostUrls(query: string, maxPosts: number): Promise<string[]> {
  const posts = await apifyRunSync<ApifyPost>(
    "clockworks~tiktok-scraper",
    {
      searchQueries:   [query],
      searchSection:   "top",
      maxPostsPerPage: Math.min(maxPosts, 20),
      maxItems:        maxPosts,
      proxyConfiguration: { useApifyProxy: true },
    },
    90,
  );

  return posts
    .map(p => p.webVideoUrl ?? p.shareUrl ?? p.videoUrl)
    .filter((u): u is string => Boolean(u));
}

// ── Step 2: fetch comments for those URLs ─────────────────────────────────────

async function fetchComments(
  postUrls:        string[],
  commentsPerPost: number,
  query:           string,
): Promise<ScrapedComment[]> {
  if (postUrls.length === 0) return [];

  const raw = await apifyRunSync<ApifyComment>(
    "clockworks~tiktok-comments-scraper",
    {
      postURLs:        postUrls,
      commentsPerPost: Math.min(commentsPerPost, 100),
      proxyConfiguration: { useApifyProxy: true },
    },
    120,
  );

  const song        = resolveSong(query);
  const scrapedAt   = new Date().toISOString();

  return raw
    .filter(c => c.text && c.text.trim().length > 0)
    .map(c => ({
      platform:             "tiktok",
      platform_post_id:     undefined,                       // not reliably available per comment
      platform_comment_id:  c.id,
      username:             c.uniqueId,
      display_name:         c.nickname,
      comment_text:         (c.text ?? "").trim(),
      like_count:           c.diggCount ?? 0,
      reply_count:          c.replyCount ?? 0,
      post_url:             c.postUrl,
      song_mentioned:       song,
      source_query:         query,
      scraped_at:           c.createTime
        ? new Date(c.createTime * 1000).toISOString()
        : scrapedAt,
      metadata: {
        authorId: c.authorId,
      },
    } satisfies ScrapedComment));
}

// ── Apify full pipeline ───────────────────────────────────────────────────────

async function scrapeWithApify(options: IngestOptions): Promise<ScrapedComment[]> {
  const { query, limit } = options;

  // Heuristic: pull ~3 posts, ~20 comments each → ~60 comments per query
  const maxPosts       = Math.max(3, Math.ceil(limit / 20));
  const commentsPerPost = Math.ceil(limit / maxPosts);

  console.log(`[TikTok/Apify] query="${query}" maxPosts=${maxPosts} commentsPerPost=${commentsPerPost}`);

  const postUrls = await fetchPostUrls(query, maxPosts);
  console.log(`[TikTok/Apify] found ${postUrls.length} post(s)`);

  if (postUrls.length === 0) return [];

  const comments = await fetchComments(postUrls, commentsPerPost, query);
  console.log(`[TikTok/Apify] fetched ${comments.length} comment(s)`);

  return comments.slice(0, limit);
}

// ── Playwright stub ───────────────────────────────────────────────────────────

async function scrapeWithPlaywright(_options: IngestOptions): Promise<ScrapedComment[]> {
  throw new Error(
    "Playwright scraper is not yet configured.\n" +
    "To enable:\n" +
    "  1. npm install playwright\n" +
    "  2. npx playwright install chromium\n" +
    "  3. Implement the browser automation in providers/tiktok.provider.ts\n" +
    "Or set APIFY_API_TOKEN in .env to use the Apify provider instead.",
  );
}

// ── Exported provider ─────────────────────────────────────────────────────────

export const tiktokProvider: CommentProvider = {
  name: "tiktok",

  async ingest(options: IngestOptions): Promise<ScrapedComment[]> {
    if (env.apifyToken) {
      return scrapeWithApify(options);
    }
    return scrapeWithPlaywright(options);
  },
};
