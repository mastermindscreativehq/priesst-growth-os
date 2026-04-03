/**
 * Builds trackable redirect URLs and injects them into nurture messages.
 *
 * Format: {SERVER_URL}/r/{destination}/{fanId}/{songKey}?seq={seqKey}&step={stepKey}
 *
 * For Telegram click tracking to work, SERVER_URL must be a publicly
 * reachable URL (e.g. set SERVER_URL=https://xxxx.ngrok.io in .env).
 * In local dev the links still work in a browser — just not from Telegram.
 */
import { env } from "../../config/env";
import { artistProfile } from "../../config/artist.profile";
import type { DestinationKey } from "./song.map";

export interface TrackableLinkParams {
  fanId:        string;
  destination:  DestinationKey;
  songKey:      string;
  sequenceKey?: string;
  stepKey?:     string;
}

export function buildTrackableLink(params: TrackableLinkParams): string {
  const base = env.serverUrl.replace(/\/$/, "");
  const qs: string[] = [];
  if (params.sequenceKey) qs.push(`seq=${encodeURIComponent(params.sequenceKey)}`);
  if (params.stepKey)     qs.push(`step=${encodeURIComponent(params.stepKey)}`);
  const query = qs.length ? `?${qs.join("&")}` : "";
  return `${base}/r/${params.destination}/${params.fanId}/${params.songKey}${query}`;
}

/**
 * Replace all known streaming URLs in a nurture message with tracked versions.
 * Each platform URL becomes a redirect through /r/:destination/:fanId/:songKey.
 *
 * If a URL is empty in the artist profile, it is left unchanged.
 */
export function injectTrackableLinks(
  message:     string,
  fanId:       string,
  songKey:     string,
  sequenceKey: string,
  stepKey:     string,
): string {
  let result = message;
  const base: Record<DestinationKey, string | undefined> = {
    spotify:     artistProfile.musicLinks.spotify    || undefined,
    audiomack:   artistProfile.musicLinks.audiomack  || undefined,
    apple_music: artistProfile.musicLinks.appleMusic || undefined,
  };

  for (const [dest, url] of Object.entries(base) as [DestinationKey, string | undefined][]) {
    if (!url) continue;
    const tracked = buildTrackableLink({ fanId, destination: dest, songKey, sequenceKey, stepKey });
    result = result.split(url).join(tracked);
  }

  return result;
}
