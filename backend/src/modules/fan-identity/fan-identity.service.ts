import { supabase } from "../../config/supabase";
import { detectHotLeads, type HotLeadSignal } from "./hot-leads.service";
import { queueLeadActions, type LeadQueueInput } from "./lead-capture.service";

// ── Types ─────────────────────────────────────────────────────────────────────

type ClassifiedRow = {
  id:              string;
  raw_comment_id:  string;
  category:        string;
  sentiment:       string;
  intensity:       string;
  mentioned_song:  string | null;
  quoted_lyric:    string | null;
  action_signal:   string | null;
  audience_signal: string | null;
};

type RawRow = {
  id:           string;
  platform:     string;
  username:     string | null;
  display_name: string | null;
  like_count:   number;
  song_mentioned: string | null;
};

type FanGroup = {
  platform:     string;
  username:     string;
  display_name: string | null;
  comments:     Array<ClassifiedRow & { like_count: number; raw_id: string; raw_song_mentioned: string | null }>;
};

type ExistingProfile = {
  id:                   string;
  platform:             string;
  username:             string;
  total_comments:       number;
  total_likes_received: number;
  superfan_score:       number;
  audience_segment:     string | null;
  source_song:          string | null;
  first_seen_at:        string;
};

// ── Score model ───────────────────────────────────────────────────────────────

const CATEGORY_SCORES: Record<string, number> = {
  EMOTIONAL_REACTION:    8,
  IDENTITY_RELATABILITY: 10,
  SHARE_RECOMMENDATION:  12,
  LYRIC_QUOTATION:       10,
  GROWTH_HYPE:           15,
  DISCOVERY:             6,
  COMPARISON:            5,
  CRITICISM:             -2,
};

function computeSignalScore(
  category:  string,
  sentiment: string,
  intensity: string,
  likeCount: number,
  isRepeat:  boolean,
): number {
  let score = CATEGORY_SCORES[category] ?? 0;

  if (intensity === "HIGH")   score += 8;
  if (intensity === "MEDIUM") score += 4;
  if (sentiment === "POSITIVE") score += 3;
  if (likeCount >= 50)  score += 8;
  else if (likeCount >= 20) score += 4;
  if (isRepeat) score += 10;

  return score;
}

export function getFanTier(score: number): "casual" | "warm" | "fan" | "superfan" {
  if (score >= 100) return "superfan";
  if (score >= 60)  return "fan";
  if (score >= 30)  return "warm";
  return "casual";
}

// Translate tier name to score range for DB filtering
export function tierToScoreRange(tier: string): { gte?: number; lt?: number } {
  switch (tier) {
    case "superfan": return { gte: 100 };
    case "fan":      return { gte: 60,  lt: 100 };
    case "warm":     return { gte: 30,  lt: 60  };
    case "casual":   return { lt: 30 };
    default:         return {};
  }
}

// ── Infrastructure ────────────────────────────────────────────────────────────

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

// ── Core: process fan signals after a classification batch ────────────────────

export async function processFanSignals(rawCommentIds: string[]): Promise<void> {
  if (!rawCommentIds.length) return;

  // 1. Fetch classified rows for this batch
  const { data: classifiedData, error: cErr } = await db()
    .from("comments_classified")
    .select("id, raw_comment_id, category, sentiment, intensity, mentioned_song, quoted_lyric, action_signal, audience_signal")
    .in("raw_comment_id", rawCommentIds);

  if (cErr) throw new Error(`fan-identity: classified fetch failed: ${cErr.message}`);
  const classified = (classifiedData ?? []) as ClassifiedRow[];
  if (!classified.length) return;

  // 2. Fetch raw rows that have a username
  const classifiedRawIds = classified.map(c => c.raw_comment_id);
  const { data: rawData, error: rErr } = await db()
    .from("comments_raw")
    .select("id, platform, username, display_name, like_count, song_mentioned")
    .in("id", classifiedRawIds)
    .not("username", "is", null)
    .neq("username", "");

  if (rErr) throw new Error(`fan-identity: raw fetch failed: ${rErr.message}`);
  const rawRows = (rawData ?? []) as RawRow[];
  if (!rawRows.length) return;

  const rawMap = new Map<string, RawRow>(rawRows.map(r => [r.id, r]));

  // 3. Build classified lookup by raw_comment_id
  const classifiedByRawId = new Map<string, ClassifiedRow>();
  for (const c of classified) {
    classifiedByRawId.set(c.raw_comment_id, c);
  }

  // 4. Group by (platform, username)
  const fanMap = new Map<string, FanGroup>();
  for (const raw of rawRows) {
    const cl = classifiedByRawId.get(raw.id);
    if (!cl) continue;

    const key = `${raw.platform}::${raw.username}`;
    if (!fanMap.has(key)) {
      fanMap.set(key, {
        platform:     raw.platform,
        username:     raw.username!,
        display_name: raw.display_name,
        comments:     [],
      });
    }
    fanMap.get(key)!.comments.push({
      ...cl,
      like_count:         raw.like_count ?? 0,
      raw_id:             raw.id,
      raw_song_mentioned: raw.song_mentioned,
    });
  }

  if (!fanMap.size) return;

  // 5. Fetch existing profiles (platform + username cross-lookup)
  const allPlatforms = [...new Set([...fanMap.values()].map(f => f.platform))];
  const allUsernames  = [...new Set([...fanMap.values()].map(f => f.username))];

  const { data: existingData } = await db()
    .from("fan_profiles")
    .select("id, platform, username, total_comments, total_likes_received, superfan_score, audience_segment, source_song, first_seen_at")
    .in("platform", allPlatforms)
    .in("username", allUsernames);

  const existingMap = new Map<string, ExistingProfile>();
  for (const p of (existingData ?? []) as ExistingProfile[]) {
    existingMap.set(`${p.platform}::${p.username}`, p);
  }

  // 6. Upsert fan_profiles + collect signal rows
  const signalRows: Record<string, unknown>[] = [];
  const profilePlatformMap = new Map<string, string>();
  const profileScoreMap    = new Map<string, number>();
  const now = new Date().toISOString();

  for (const [key, fan] of fanMap) {
    const existing = existingMap.get(key);
    const isRepeat  = !!existing;

    let scoreDelta       = 0;
    let commentsDelta    = 0;
    let likesDelta       = 0;
    let latestSong:        string | null = existing?.source_song ?? null;
    let latestAudience:    string | null = existing?.audience_segment ?? null;

    for (const cl of fan.comments) {
      const delta = computeSignalScore(cl.category, cl.sentiment, cl.intensity, cl.like_count, isRepeat);
      scoreDelta    += delta;
      commentsDelta += 1;
      likesDelta    += cl.like_count;

      if (cl.mentioned_song && !latestSong)  latestSong     = cl.mentioned_song;
      if (cl.audience_signal)                latestAudience = cl.audience_signal;
    }

    let profileId: string;

    if (existing) {
      // Update existing profile
      const newScore    = Math.max(0, existing.superfan_score + scoreDelta);
      const newComments = existing.total_comments + commentsDelta;
      const newLikes    = existing.total_likes_received + likesDelta;

      const { error: upErr } = await db()
        .from("fan_profiles")
        .update({
          last_seen_at:         now,
          total_comments:       newComments,
          total_likes_received: newLikes,
          superfan_score:       newScore,
          audience_segment:     latestAudience ?? existing.audience_segment,
          source_song:          latestSong     ?? existing.source_song,
          updated_at:           now,
        })
        .eq("id", existing.id);

      if (upErr) {
        console.error(`[FanIdentity] Update failed for ${key}: ${upErr.message}`);
        continue;
      }
      profileId = existing.id;
      profilePlatformMap.set(profileId, fan.platform);
      profileScoreMap.set(profileId, newScore);

    } else {
      // Insert new profile
      const { data: inserted, error: insErr } = await db()
        .from("fan_profiles")
        .insert({
          platform:             fan.platform,
          username:             fan.username,
          display_name:         fan.display_name,
          profile_url:          null,
          first_seen_at:        now,
          last_seen_at:         now,
          total_comments:       commentsDelta,
          total_likes_received: likesDelta,
          superfan_score:       Math.max(0, scoreDelta),
          audience_segment:     latestAudience,
          source_song:          latestSong,
          created_at:           now,
          updated_at:           now,
        })
        .select("id")
        .single();

      if (insErr || !inserted) {
        console.error(`[FanIdentity] Insert failed for ${key}: ${insErr?.message}`);
        continue;
      }
      profileId = inserted.id;
      profilePlatformMap.set(profileId, fan.platform);
      profileScoreMap.set(profileId, Math.max(0, scoreDelta));
    }

    // Build signal rows for each classified comment from this fan
    for (const cl of fan.comments) {
      signalRows.push({
        fan_profile_id:        profileId,
        raw_comment_id:        cl.raw_id,
        classified_comment_id: cl.id,
        signal_type:           cl.category,
        sentiment:             cl.sentiment,
        intensity:             cl.intensity,
        // Prefer AI-classified song; fall back to query-resolved song from comments_raw
        mentioned_song:        cl.mentioned_song ?? cl.raw_song_mentioned,
        quoted_lyric:          cl.quoted_lyric,
        action_signal:         cl.action_signal,
        audience_signal:       cl.audience_signal,
        like_count:            cl.like_count,
        created_at:            now,
      });
    }
  }

  // 7. Bulk insert fan_signals
  if (signalRows.length) {
    const { error: sigErr } = await db().from("fan_signals").insert(signalRows);
    if (sigErr) {
      console.error(`[FanIdentity] fan_signals insert failed: ${sigErr.message}`);
    }
  }

  // 8. Detect and store hot leads from this batch
  const hotLeadSignals: HotLeadSignal[] = signalRows
    .filter(r => r.classified_comment_id && r.fan_profile_id)
    .map(r => ({
      fan_profile_id:        r.fan_profile_id as string,
      classified_comment_id: r.classified_comment_id as string,
      signal_type:           r.signal_type as string,
      sentiment:             r.sentiment as string,
      intensity:             r.intensity as string,
    }));

  const hotLeadCount = await detectHotLeads(hotLeadSignals);

  // 9. Queue lead capture actions from this batch
  const leadQueueInputs: LeadQueueInput[] = signalRows
    .filter(r => r.fan_profile_id && r.classified_comment_id)
    .map(r => ({
      fan_profile_id:    r.fan_profile_id    as string,
      source_comment_id: r.classified_comment_id as string,
      source_platform:   profilePlatformMap.get(r.fan_profile_id as string) ?? "",
      trigger_type:      r.signal_type       as string,
      intensity:         r.intensity         as string,
      superfan_score:    profileScoreMap.get(r.fan_profile_id as string) ?? 0,
    }));

  const queueCount = await queueLeadActions(leadQueueInputs);

  console.log(
    `[FanIdentity] Processed ${fanMap.size} fan profile(s), ${signalRows.length} signal(s),` +
    ` ${hotLeadCount} new hot lead(s) created, ${queueCount} lead queue action(s) queued`,
  );
}

// ── Query: profiles ───────────────────────────────────────────────────────────

export type FanProfileFilters = {
  platform?: string;
  tier?:     string;
  song?:     string;
  limit?:    number;
};

export async function getFanProfiles(filters: FanProfileFilters = {}) {
  const limit = Math.min(filters.limit ?? 100, 500);

  // If song filter is provided, resolve matching profile IDs via fan_signals
  let songProfileIds: string[] | null = null;
  if (filters.song) {
    const { data: sigData, error: sigErr } = await db()
      .from("fan_signals")
      .select("fan_profile_id")
      .eq("mentioned_song", filters.song);

    if (sigErr) throw new Error(`getFanProfiles song lookup failed: ${sigErr.message}`);

    // Deduplicate profile IDs
    songProfileIds = [...new Set((sigData ?? []).map((r: { fan_profile_id: string }) => r.fan_profile_id))];

    // No signals for this song → return empty immediately
    if (!songProfileIds.length) return [];
  }

  let query = db()
    .from("fan_profiles")
    .select("*")
    .order("superfan_score", { ascending: false })
    .limit(limit);

  if (filters.platform)    query = query.eq("platform", filters.platform);
  if (songProfileIds)      query = query.in("id", songProfileIds);

  if (filters.tier) {
    const range = tierToScoreRange(filters.tier);
    if (range.gte !== undefined) query = query.gte("superfan_score", range.gte);
    if (range.lt  !== undefined) query = query.lt("superfan_score",  range.lt);
  }

  const { data, error } = await query;
  if (error) throw new Error(`getFanProfiles failed: ${error.message}`);

  return ((data ?? []) as Record<string, unknown>[]).map(p => ({
    ...p,
    fan_tier: getFanTier(Number(p.superfan_score) ?? 0),
  }));
}

export async function getTopFans(limit = 20) {
  const { data, error } = await db()
    .from("fan_profiles")
    .select("*")
    .order("superfan_score", { ascending: false })
    .limit(Math.min(limit, 100));

  if (error) throw new Error(`getTopFans failed: ${error.message}`);

  return ((data ?? []) as Record<string, unknown>[]).map(p => ({
    ...p,
    fan_tier: getFanTier(Number(p.superfan_score) ?? 0),
  }));
}

// ── Query: signals ────────────────────────────────────────────────────────────

export type FanSignalFilters = {
  limit?: number;
};

// ── Backfill: populate missing fan_signals.mentioned_song ────────────────────
//
// Sources tried in order per signal:
//   1. comments_raw.song_mentioned  (set from scrape query context)
//   2. comments_classified.mentioned_song  (set by AI classifier)
//
// Updates are batched per distinct song value to minimise round-trips.

export async function backfillFanSignalsSong(): Promise<{ updated: number }> {
  // 1. Fetch all signals missing mentioned_song
  const { data: signals, error: sErr } = await db()
    .from("fan_signals")
    .select("id, raw_comment_id, classified_comment_id")
    .is("mentioned_song", null);

  if (sErr) throw new Error(`backfillFanSignalsSong signals fetch: ${sErr.message}`);
  if (!signals?.length) return { updated: 0 };

  type SignalRow = { id: string; raw_comment_id: string | null; classified_comment_id: string | null };
  const typedSignals = signals as SignalRow[];

  // 2. Build song maps from comments_raw
  const rawIds = [...new Set(typedSignals.map(s => s.raw_comment_id).filter(Boolean) as string[])];
  const rawSongMap = new Map<string, string>();

  if (rawIds.length) {
    const { data: raws, error: rErr } = await db()
      .from("comments_raw")
      .select("id, song_mentioned")
      .in("id", rawIds)
      .not("song_mentioned", "is", null);

    if (rErr) throw new Error(`backfillFanSignalsSong raw fetch: ${rErr.message}`);
    for (const r of (raws ?? []) as { id: string; song_mentioned: string }[]) {
      if (r.song_mentioned) rawSongMap.set(r.id, r.song_mentioned);
    }
  }

  // 3. Build song maps from comments_classified (fallback)
  const classifiedIds = [...new Set(typedSignals.map(s => s.classified_comment_id).filter(Boolean) as string[])];
  const classifiedSongMap = new Map<string, string>();

  if (classifiedIds.length) {
    const { data: classified, error: cErr } = await db()
      .from("comments_classified")
      .select("id, mentioned_song")
      .in("id", classifiedIds)
      .not("mentioned_song", "is", null);

    if (cErr) throw new Error(`backfillFanSignalsSong classified fetch: ${cErr.message}`);
    for (const c of (classified ?? []) as { id: string; mentioned_song: string }[]) {
      if (c.mentioned_song) classifiedSongMap.set(c.id, c.mentioned_song);
    }
  }

  // 4. Resolve song per signal; group signal IDs by song value for batch updates
  const songToIds = new Map<string, string[]>();
  for (const signal of typedSignals) {
    const song =
      (signal.raw_comment_id        ? rawSongMap.get(signal.raw_comment_id)        : undefined) ??
      (signal.classified_comment_id ? classifiedSongMap.get(signal.classified_comment_id) : undefined);

    if (!song) continue;

    if (!songToIds.has(song)) songToIds.set(song, []);
    songToIds.get(song)!.push(signal.id);
  }

  if (!songToIds.size) {
    console.log("[FanIdentity] backfill: no resolvable songs found in source tables");
    return { updated: 0 };
  }

  // 5. Batch update — one query per distinct song value
  let updated = 0;
  for (const [song, ids] of songToIds) {
    const { error: uErr } = await db()
      .from("fan_signals")
      .update({ mentioned_song: song })
      .in("id", ids);

    if (uErr) {
      console.warn(`[FanIdentity] backfill update failed for song="${song}": ${uErr.message}`);
    } else {
      updated += ids.length;
    }
  }

  console.log(`[FanIdentity] Backfilled mentioned_song on ${updated} fan_signal(s)`);
  return { updated };
}

export async function getFanSignals(filters: FanSignalFilters = {}) {
  const limit = Math.min(filters.limit ?? 50, 200);

  const { data, error } = await db()
    .from("fan_signals")
    .select(`
      *,
      fan_profiles (platform, username, display_name, superfan_score)
    `)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`getFanSignals failed: ${error.message}`);
  return data ?? [];
}
