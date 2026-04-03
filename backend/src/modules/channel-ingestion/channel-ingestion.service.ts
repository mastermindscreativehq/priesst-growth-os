/**
 * Channel Ingestion Service — YouTube channel-based comment scraping.
 *
 * Pipeline:
 *   1. Parse channel URL → resolve channel ID via YouTube Data API
 *   2. Fetch the channel's uploads playlist
 *   3. Collect up to `maxVideos` video IDs from the playlist
 *   4. For each video, run ingestYouTubeFromApifyVideo()
 *   5. Update channel_ingestion_jobs with run stats
 *
 * All YouTube Data API calls use the existing YOUTUBE_API_KEY.
 * Comment scraping uses the existing Apify pipeline.
 */

import { supabase } from "../../config/supabase";
import { env } from "../../config/env";
import { ingestYouTubeFromApifyVideo } from "../../services/ingestion.service";
import type { ApifyIngestResult } from "../../services/ingestion.service";

const YT_BASE = "https://www.googleapis.com/youtube/v3";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ChannelIngestResult {
  channelId:    string;
  channelName:  string;
  videoCount:   number;
  totalFetched: number;
  totalInserted: number;
  totalSkipped:  number;
  errors:        number;
}

interface PlaylistItem {
  snippet?: {
    resourceId?: { videoId?: string };
    title?:      string;
  };
}

// ── YouTube API helpers ───────────────────────────────────────────────────────

function requireApiKey(): string {
  if (!env.youtubeApiKey) throw new Error("YOUTUBE_API_KEY not set");
  return env.youtubeApiKey;
}

/** Parse channel ID or handle from URL */
function parseChannelUrl(url: string): { type: "id" | "handle" | "custom"; value: string } {
  const u = url.trim().replace(/\/$/, "");

  // /channel/UCxxxxxxx
  const channelMatch = u.match(/youtube\.com\/channel\/(UC[\w-]+)/i);
  if (channelMatch) return { type: "id", value: channelMatch[1] };

  // /@handle
  const handleMatch = u.match(/youtube\.com\/@([\w.-]+)/i);
  if (handleMatch) return { type: "handle", value: handleMatch[1] };

  // /c/customname or /user/name
  const customMatch = u.match(/youtube\.com\/(?:c|user)\/([\w.-]+)/i);
  if (customMatch) return { type: "custom", value: customMatch[1] };

  throw new Error(`Cannot parse channel URL: ${url}`);
}

/** Resolve channel URL → { channelId, channelName } */
async function resolveChannel(channelUrl: string): Promise<{ channelId: string; channelName: string }> {
  const apiKey = requireApiKey();
  const parsed = parseChannelUrl(channelUrl);

  let endpoint: string;
  if (parsed.type === "id") {
    endpoint = `${YT_BASE}/channels?part=snippet,contentDetails&id=${encodeURIComponent(parsed.value)}&key=${apiKey}`;
  } else if (parsed.type === "handle") {
    endpoint = `${YT_BASE}/channels?part=snippet,contentDetails&forHandle=${encodeURIComponent(parsed.value)}&key=${apiKey}`;
  } else {
    endpoint = `${YT_BASE}/channels?part=snippet,contentDetails&forUsername=${encodeURIComponent(parsed.value)}&key=${apiKey}`;
  }

  const res = await fetch(endpoint);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`YouTube channels API failed (${res.status}): ${body.slice(0, 200)}`);
  }

  const data = await res.json() as {
    items?: Array<{
      id: string;
      snippet?: { title?: string };
      contentDetails?: { relatedPlaylists?: { uploads?: string } };
    }>;
  };

  const item = data.items?.[0];
  if (!item) throw new Error(`No channel found for URL: ${channelUrl}`);

  return {
    channelId:   item.id,
    channelName: item.snippet?.title ?? "Unknown Channel",
  };
}

/** Get video IDs from a channel's uploads playlist */
async function getChannelVideoIds(channelId: string, maxVideos: number): Promise<string[]> {
  const apiKey = requireApiKey();

  // 1. Get uploads playlist ID
  const channelRes = await fetch(
    `${YT_BASE}/channels?part=contentDetails&id=${channelId}&key=${apiKey}`,
  );
  if (!channelRes.ok) throw new Error(`Channel details fetch failed (${channelRes.status})`);

  const channelData = await channelRes.json() as {
    items?: Array<{ contentDetails?: { relatedPlaylists?: { uploads?: string } } }>;
  };

  const uploadsPlaylistId = channelData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylistId) throw new Error(`No uploads playlist found for channel ${channelId}`);

  // 2. Fetch video IDs from uploads playlist
  const videoIds: string[] = [];
  let pageToken: string | undefined;

  while (videoIds.length < maxVideos) {
    const remaining = maxVideos - videoIds.length;
    const pageSize  = Math.min(remaining, 50);

    const params = new URLSearchParams({
      part:       "snippet",
      playlistId: uploadsPlaylistId,
      maxResults: String(pageSize),
      key:        apiKey,
    });
    if (pageToken) params.set("pageToken", pageToken);

    const playlistRes = await fetch(`${YT_BASE}/playlistItems?${params}`);
    if (!playlistRes.ok) break;

    const playlistData = await playlistRes.json() as {
      items?:         PlaylistItem[];
      nextPageToken?: string;
    };

    for (const item of playlistData.items ?? []) {
      const vid = item.snippet?.resourceId?.videoId;
      if (vid) videoIds.push(vid);
    }

    pageToken = playlistData.nextPageToken;
    if (!pageToken) break;
  }

  return videoIds;
}

// ── Public API ────────────────────────────────────────────────────────────────

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

/** Ingest comments from all videos in a YouTube channel */
export async function ingestChannel(
  channelUrl:          string,
  maxVideos:           number = 10,
  maxCommentsPerVideo: number = 50,
): Promise<ChannelIngestResult> {
  console.log(`[ChannelIngest] Starting — url="${channelUrl}" maxVideos=${maxVideos}`);

  const { channelId, channelName } = await resolveChannel(channelUrl);
  console.log(`[ChannelIngest] Resolved: channelId=${channelId} name="${channelName}"`);

  const videoIds = await getChannelVideoIds(channelId, maxVideos);
  console.log(`[ChannelIngest] Found ${videoIds.length} video(s) to scrape`);

  let totalFetched  = 0;
  let totalInserted = 0;
  let totalSkipped  = 0;
  let errors        = 0;

  for (const videoId of videoIds) {
    const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
    try {
      const result: ApifyIngestResult = await ingestYouTubeFromApifyVideo(videoUrl, maxCommentsPerVideo);
      totalFetched  += result.fetched;
      totalInserted += result.inserted;
      totalSkipped  += result.skipped;
      console.log(
        `[ChannelIngest] video=${videoId} ` +
        `fetched=${result.fetched} inserted=${result.inserted} skipped=${result.skipped}`,
      );
    } catch (err) {
      errors++;
      console.error(`[ChannelIngest] video=${videoId} error:`, (err as Error).message);
    }
  }

  console.log(
    `[ChannelIngest] Complete — ` +
    `videos=${videoIds.length} fetched=${totalFetched} inserted=${totalInserted} ` +
    `skipped=${totalSkipped} errors=${errors}`,
  );

  return { channelId, channelName, videoCount: videoIds.length, totalFetched, totalInserted, totalSkipped, errors };
}

// ── Job management ────────────────────────────────────────────────────────────

/** Run all active channel ingestion jobs */
export async function runActiveChannelJobs(): Promise<{ ran: number; errors: number }> {
  const now = new Date();

  // Fetch jobs that are due (next_run_at <= now OR never run)
  const { data: jobs, error } = await db()
    .from("channel_ingestion_jobs")
    .select("id, channel_url, channel_id, channel_name, max_videos, max_comments_per_video")
    .eq("status", "active")
    .or(`next_run_at.lte.${now.toISOString()},next_run_at.is.null`);

  if (error) {
    console.error("[ChannelScheduler] Fetch jobs failed:", error.message);
    return { ran: 0, errors: 1 };
  }

  let ran    = 0;
  let errors = 0;

  for (const job of jobs ?? []) {
    try {
      const result = await ingestChannel(
        job.channel_url,
        job.max_videos,
        job.max_comments_per_video,
      );

      // Update job with results and schedule next run (4 hours from now)
      const nextRun = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
      await db()
        .from("channel_ingestion_jobs")
        .update({
          channel_id:           result.channelId,
          channel_name:         result.channelName,
          last_run_at:          now.toISOString(),
          next_run_at:          nextRun,
          last_video_count:     result.videoCount,
          last_comment_count:   result.totalFetched,
          last_inserted_count:  result.totalInserted,
          error_message:        null,
          status:               "active",
          updated_at:           now.toISOString(),
        })
        .eq("id", job.id);

      ran++;
    } catch (err) {
      errors++;
      const msg = (err as Error).message;
      console.error(`[ChannelScheduler] Job ${job.id} failed:`, msg);

      await db()
        .from("channel_ingestion_jobs")
        .update({
          status:        "error",
          error_message: msg.slice(0, 500),
          last_run_at:   now.toISOString(),
          updated_at:    now.toISOString(),
        })
        .eq("id", job.id);
    }
  }

  return { ran, errors };
}

// ── CRUD for channel jobs ─────────────────────────────────────────────────────

export async function addChannelJob(
  channelUrl:          string,
  maxVideos:           number = 10,
  maxCommentsPerVideo: number = 50,
): Promise<string> {
  const { data, error } = await db()
    .from("channel_ingestion_jobs")
    .upsert(
      { channel_url: channelUrl, max_videos: maxVideos, max_comments_per_video: maxCommentsPerVideo, status: "active" },
      { onConflict: "channel_url" },
    )
    .select("id")
    .single();

  if (error) throw new Error(`addChannelJob failed: ${error.message}`);
  return data.id;
}

export async function listChannelJobs() {
  const { data, error } = await db()
    .from("channel_ingestion_jobs")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(`listChannelJobs failed: ${error.message}`);
  return data ?? [];
}

export async function pauseChannelJob(id: string): Promise<void> {
  const { error } = await db()
    .from("channel_ingestion_jobs")
    .update({ status: "paused", updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw new Error(`pauseChannelJob failed: ${error.message}`);
}
