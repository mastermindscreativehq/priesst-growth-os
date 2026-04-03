import type { Request, Response } from "express";
import {
  ingestTikTok,
  ingestYouTubeDiscover,
  ingestYouTubeComments,
  ingestYouTubeFullRun,
} from "./comments-ingest.service";
import { PRIESST_DISCOVERY_QUERIES } from "./providers/youtube.provider";
import { ingestYouTubeFromApify, ingestYouTubeFromApifyVideo } from "../../services/ingestion.service";

// ── POST /api/comments/ingest/tiktok ─────────────────────────────────────────

export async function ingestTikTokHandler(req: Request, res: Response): Promise<void> {
  const { query, limit } = req.body as { query?: unknown; limit?: unknown };

  if (!query || typeof query !== "string" || !query.trim()) {
    res.status(400).json({ ok: false, error: "query is required" });
    return;
  }

  const resolvedLimit = typeof limit === "number" && limit > 0
    ? Math.min(limit, 200)
    : 50;

  try {
    const result = await ingestTikTok({ query: query.trim(), limit: resolvedLimit });
    res.json({ ok: true, data: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Ingest/TikTok] Handler error:", msg);
    res.status(500).json({ ok: false, error: msg });
  }
}

// ── POST /api/comments/ingest/youtube/discover ───────────────────────────────
// Body: { queries?: string[], maxPerQuery?: number }

export async function discoverYouTubeHandler(req: Request, res: Response): Promise<void> {
  const body        = req.body as { queries?: unknown; maxPerQuery?: unknown };
  const queries     = Array.isArray(body.queries) && body.queries.length > 0
    ? (body.queries as string[]).filter(q => typeof q === "string" && q.trim())
    : PRIESST_DISCOVERY_QUERIES;
  const maxPerQuery = typeof body.maxPerQuery === "number" && body.maxPerQuery > 0
    ? Math.min(body.maxPerQuery, 50)
    : 10;

  try {
    const result = await ingestYouTubeDiscover(queries, maxPerQuery);
    res.json({ ok: true, data: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Ingest/YouTube/Discover] Handler error:", msg);
    res.status(500).json({ ok: false, error: msg });
  }
}

// ── POST /api/comments/ingest/youtube/comments ───────────────────────────────
// Body: { videoIds: string[], limit?: number, sourceQuery?: string }

export async function ingestYouTubeCommentsHandler(req: Request, res: Response): Promise<void> {
  const body = req.body as { videoIds?: unknown; limit?: unknown; sourceQuery?: unknown };

  if (!Array.isArray(body.videoIds) || body.videoIds.length === 0) {
    res.status(400).json({ ok: false, error: "videoIds array is required" });
    return;
  }

  const videoIds    = (body.videoIds as string[]).filter(id => typeof id === "string" && id.trim());
  const limit       = typeof body.limit === "number" && body.limit > 0
    ? Math.min(body.limit, 500)
    : 200;
  const sourceQuery = typeof body.sourceQuery === "string" && body.sourceQuery.trim()
    ? body.sourceQuery.trim()
    : "PRIESST";

  try {
    const result = await ingestYouTubeComments(videoIds, limit, sourceQuery);
    res.json({ ok: true, data: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Ingest/YouTube/Comments] Handler error:", msg);
    res.status(500).json({ ok: false, error: msg });
  }
}

// ── POST /api/comments/ingest/youtube/full-run ───────────────────────────────
// Body: { queries?: string[], limit?: number, maxPerQuery?: number }
// All fields are optional — omitting them uses PRIESST artist defaults.

const FULL_RUN_DEFAULT_QUERIES = [
  "PRIESST",
  "KURIMA",
  "PRIESST music",
  "PRIESST KURIMA",
  "Caleb Odugbose",
];

// ── POST /api/comments/ingest/apify/youtube ───────────────────────────────────
// Body: { query?: string, maxComments?: number }
// Triggers a single Apify-based YouTube comment scrape and ingestion.
// If query is omitted the default PRIESST query is used.

export async function ingestApifyYouTubeHandler(req: Request, res: Response): Promise<void> {
  const body = (req.body ?? {}) as { query?: unknown; maxComments?: unknown };

  const query = typeof body.query === "string" && body.query.trim()
    ? body.query.trim()
    : "PRIESST";

  const maxComments = typeof body.maxComments === "number" && body.maxComments > 0
    ? Math.min(body.maxComments, 500)
    : 100;

  try {
    const result = await ingestYouTubeFromApify(query, maxComments);
    res.json({ ok: true, data: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Ingest/Apify/YouTube] Handler error:", msg);
    res.status(500).json({ ok: false, error: msg });
  }
}

// ── POST /api/comments/ingest/apify/video ────────────────────────────────────
// Body: { videoUrl: string, maxComments?: number }
// Direct-video mode: startUrls only, no searchQueries.

export async function ingestApifyVideoHandler(req: Request, res: Response): Promise<void> {
  const body = (req.body ?? {}) as { videoUrl?: unknown; maxComments?: unknown };

  if (!body.videoUrl || typeof body.videoUrl !== "string" || !body.videoUrl.trim()) {
    res.status(400).json({ ok: false, error: "videoUrl is required" });
    return;
  }

  const videoUrl    = body.videoUrl.trim();
  const maxComments = typeof body.maxComments === "number" && body.maxComments > 0
    ? Math.min(body.maxComments, 500)
    : 100;

  try {
    const result = await ingestYouTubeFromApifyVideo(videoUrl, maxComments);
    res.json({ ok: true, ...result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Ingest/Apify/Video] Handler error:", msg);
    res.status(500).json({ ok: false, error: msg });
  }
}

// ── POST /api/comments/ingest/apify/videos ───────────────────────────────────
// Body: { videoUrls: string[], maxComments?: number }
// Loops through each URL, calls ingestYouTubeFromApifyVideo, aggregates totals.

export async function ingestApifyVideosHandler(req: Request, res: Response): Promise<void> {
  const body = (req.body ?? {}) as { videoUrls?: unknown; maxComments?: unknown };

  if (!Array.isArray(body.videoUrls) || body.videoUrls.length === 0) {
    res.status(400).json({ ok: false, error: "videoUrls array is required" });
    return;
  }

  const videoUrls = (body.videoUrls as unknown[]).filter(
    (u): u is string => typeof u === "string" && u.trim().length > 0,
  );

  if (videoUrls.length === 0) {
    res.status(400).json({ ok: false, error: "videoUrls must contain at least one non-empty string" });
    return;
  }

  const maxComments = typeof body.maxComments === "number" && body.maxComments > 0
    ? Math.min(body.maxComments, 500)
    : 100;

  let totalFetched  = 0;
  let totalInserted = 0;
  let totalSkipped  = 0;
  let totalFailed   = 0;
  const perVideo: { url: string; fetched: number; inserted: number; skipped: number; failed: number; error?: string }[] = [];

  for (const url of videoUrls) {
    try {
      const result = await ingestYouTubeFromApifyVideo(url.trim(), maxComments);
      totalFetched  += result.fetched;
      totalInserted += result.inserted;
      totalSkipped  += result.skipped;
      totalFailed   += result.failed;
      perVideo.push({ url, fetched: result.fetched, inserted: result.inserted, skipped: result.skipped, failed: result.failed });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[Ingest/Apify/Videos] Failed for url="${url}":`, msg);
      totalFailed++;
      perVideo.push({ url, fetched: 0, inserted: 0, skipped: 0, failed: 1, error: msg });
    }
  }

  res.json({
    ok: true,
    total: { fetched: totalFetched, inserted: totalInserted, skipped: totalSkipped, failed: totalFailed },
    perVideo,
  });
}

// ── POST /api/comments/ingest/youtube/full-run ───────────────────────────────
// Body: { queries?: string[], limit?: number, maxPerQuery?: number }
// All fields are optional — omitting them uses PRIESST artist defaults.

export async function ingestYouTubeFullRunHandler(req: Request, res: Response): Promise<void> {
  // Guard: req.body may be undefined when Content-Type header is absent
  const body = (req.body ?? {}) as { queries?: unknown; limit?: unknown; maxPerQuery?: unknown };

  // Validate queries only when explicitly provided
  if (body.queries !== undefined && body.queries !== null) {
    if (!Array.isArray(body.queries)) {
      res.status(400).json({ ok: false, error: "queries must be an array of strings" });
      return;
    }
  }

  const filteredQueries = Array.isArray(body.queries)
    ? (body.queries as unknown[]).filter((q): q is string => typeof q === "string" && q.trim().length > 0)
    : [];

  const queries = filteredQueries.length > 0 ? filteredQueries : FULL_RUN_DEFAULT_QUERIES;

  const limit = typeof body.limit === "number" && body.limit > 0
    ? Math.min(body.limit, 500)
    : 50;

  const maxPerQuery = typeof body.maxPerQuery === "number" && body.maxPerQuery > 0
    ? Math.min(body.maxPerQuery, 50)
    : 5;

  console.log("[Ingest/YouTube/FullRun] normalized payload:", { queries, limit, maxPerQuery });

  try {
    const result = await ingestYouTubeFullRun(queries, limit, maxPerQuery);
    res.json({ ok: true, data: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Ingest/YouTube/FullRun] Handler error:", msg);
    res.status(500).json({ ok: false, error: msg });
  }
}
