/**
 * PRIESST song map + destination URL registry.
 *
 * All four songs are on the KURIMA EP and currently share the same artist
 * page per platform. Song key is used for attribution only — we track
 * *which song* drove the click, not a per-song URL (until deep links exist).
 */
import { artistProfile } from "../../config/artist.profile";

export type DestinationKey = "spotify" | "audiomack" | "apple_music";
export type SongKey        = "KURIMA" | "FAMILY" | "1111" | "AKONUCHE";

export const SONG_KEYS: SongKey[] = ["KURIMA", "FAMILY", "1111", "AKONUCHE"];

// Song key → human label (for display)
export const SONG_LABELS: Record<SongKey, string> = {
  KURIMA:   "KURIMA",
  FAMILY:   "FAMILY",
  "1111":   "11:11",
  AKONUCHE: "Akonuche",
};

// Destination key → actual streaming URL from artist profile
export const DESTINATION_URLS: Record<DestinationKey, string | undefined> = {
  spotify:     artistProfile.musicLinks.spotify    || undefined,
  audiomack:   artistProfile.musicLinks.audiomack  || undefined,
  apple_music: artistProfile.musicLinks.appleMusic || undefined,
};

export const DESTINATION_LABELS: Record<DestinationKey, string> = {
  spotify:     "Spotify",
  audiomack:   "Audiomack",
  apple_music: "Apple Music",
};

export function getDestinationUrl(destination: string): string | null {
  return DESTINATION_URLS[destination as DestinationKey] ?? null;
}

/**
 * Normalize a song name from nurture sequence to a SongKey.
 * e.g. "11:11" → "1111", "Akonuche" → "AKONUCHE"
 */
export function normalizeSongKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
