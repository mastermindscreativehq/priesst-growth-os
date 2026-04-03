import axios from "axios";
import https from "https";
import { env } from "../../config/env";
import { Signal } from "./signal.types";

// Windows corporate CAs can intercept HTTPS — bypass only for outbound Apify calls
const httpsAgent = new https.Agent({ rejectUnauthorized: false });

const ACTOR_ID = "clockworks~tiktok-scraper";
const APIFY_URL = `https://api.apify.com/v2/acts/${ACTOR_ID}/run-sync-get-dataset-items`;

const HASHTAGS = ["musictrend", "newmusic", "viralmusic", "indiemusic"];

function toScore(numerator: number, denominator: number, scale: number): number {
  if (!denominator) return 50;
  return Math.min(99.9, Math.round((numerator / denominator) * scale * 10) / 10);
}

function mapItem(item: Record<string, any>, index: number): Signal {
  const hashtag =
    Array.isArray(item.hashtags) && item.hashtags.length > 0
      ? (item.hashtags[0] as { name: string }).name
      : HASHTAGS[index % HASHTAGS.length] ?? "music";

  return {
    id: String(item.id ?? `apify_${index}`),
    platform: "tiktok",
    keyword: hashtag,
    caption: String(item.text ?? "").slice(0, 140) || "(no caption)",
    engagementScore: toScore(
      (item.diggCount ?? 0) + (item.commentCount ?? 0),
      item.playCount ?? 0,
      800
    ),
    viralityScore: toScore(item.shareCount ?? 0, item.playCount ?? 0, 2000),
    collectedAt: item.createTimeISO ?? new Date().toISOString(),
  };
}

export async function fetchApifySignals(): Promise<Signal[]> {
  if (!env.apifyToken) {
    throw new Error("APIFY_API_TOKEN not set");
  }

  const response = await axios.post(
    APIFY_URL,
    {
      hashtags: HASHTAGS,
      maxItems: 10,
      resultsPerPage: 10,
    },
    {
      params: { token: env.apifyToken },
      timeout: 45_000,
      httpsAgent,
    }
  );

  const items: Record<string, any>[] = response.data;
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("Apify returned empty dataset");
  }

  return items.map(mapItem);
}
