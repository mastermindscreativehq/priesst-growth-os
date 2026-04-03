// ── Normalized comment from any platform ─────────────────────────────────────

export interface ScrapedComment {
  platform:               string;
  platform_post_id?:      string;
  platform_comment_id?:   string;
  parent_comment_id?:     string;
  username?:              string;
  display_name?:          string;
  comment_text:           string;
  like_count?:            number;
  reply_count?:           number;
  post_url?:              string;          // stored in content_url column
  song_mentioned?:        string;
  artist_mentioned?:      string;
  source_query:           string;
  scraped_at:             string;          // ISO timestamp: when we scraped
  comment_published_at?:  string;          // ISO timestamp: when platform says comment was posted
  metadata?:              Record<string, unknown>;
  raw_payload?:           Record<string, unknown>; // full raw API response item
}

// ── Provider contract ─────────────────────────────────────────────────────────

export interface IngestOptions {
  query:  string;   // search term / hashtag / keyword
  limit:  number;   // max comments to return
}

export interface IngestResult {
  inserted: number;
  skipped:  number;  // duplicates detected and skipped
  samples:  ScrapedComment[];
}

export interface CommentProvider {
  readonly name: string;
  ingest(options: IngestOptions): Promise<ScrapedComment[]>;
}

// ── YouTube-specific types (extended provider contract) ───────────────────────

export interface YouTubeVideoResult {
  videoId:      string;
  title:        string;
  channelTitle: string;
  publishedAt:  string;
  url:          string;
  query:        string;   // which search query surfaced this video
}

export interface YouTubeProvider extends CommentProvider {
  discoverVideos(
    queries:       string[],
    maxPerQuery?:  number,
  ): Promise<YouTubeVideoResult[]>;

  fetchCommentsByVideoIds(
    videoIds:    string[],
    limit:       number,
    sourceQuery?: string,
  ): Promise<ScrapedComment[]>;
}

// ── Registry helper (add providers here as they are built) ────────────────────

export type PlatformKey = "tiktok" | "instagram" | "youtube" | "twitter";
