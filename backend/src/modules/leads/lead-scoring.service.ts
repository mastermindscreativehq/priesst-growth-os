/**
 * Lead Scoring Service — 0-100 normalized score per fan profile.
 *
 * Score components:
 *   1. Superfan base score (from fan_profiles.superfan_score)  — up to 50 pts
 *   2. Hot lead detection                                       — 20 pts
 *   3. Conversion activity (stream_events)                     — up to 15 pts
 *   4. Recent activity (signal in last 7 days)                 — 10 pts
 *   5. Signal diversity (unique signal types)                  — up to 5 pts
 *
 * Tiers: cold (0-29) | warm (30-59) | hot (60-79) | vip (80-100)
 */

import { supabase } from "../../config/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ScoreTier = "cold" | "warm" | "hot" | "vip";

export interface LeadScoreResult {
  fanProfileId:       string;
  platform:           string;
  username:           string;
  displayName:        string | null;
  leadScore:          number;
  scoreTier:          ScoreTier;
  superfanScore:      number;
  isHotLead:          boolean;
  conversionCount:    number;
  hasRecentSignal:    boolean;
  signalTypeCount:    number;
  recommendedAction:  string;
}

export interface ScoreHistoryEntry {
  score:     number;
  tier:      ScoreTier;
  scoredAt:  string;
}

// ── Tier / action mapping ─────────────────────────────────────────────────────

export function getScoreTier(score: number): ScoreTier {
  if (score >= 80) return "vip";
  if (score >= 60) return "hot";
  if (score >= 30) return "warm";
  return "cold";
}

export function getTierAction(tier: ScoreTier): string {
  switch (tier) {
    case "vip":  return "vip_offer";
    case "hot":  return "ambassador_invite";
    case "warm": return "community_invite";
    default:     return "monitor";
  }
}

// ── Core formula ─────────────────────────────────────────────────────────────

function computeScore(data: {
  superfanScore:   number;
  isHotLead:       boolean;
  conversionCount: number;
  hasRecentSignal: boolean;
  signalTypeCount: number;
}): number {
  // 1. Base from superfan score — normalize 0-100 raw to 0-50 pts
  //    Reference: superfan_score of 100 → full 50 pts; capped at 50
  const base = Math.min(50, Math.round(data.superfanScore / 2));

  // 2. Hot lead signal
  const hotLeadBonus = data.isHotLead ? 20 : 0;

  // 3. Conversion activity (5 pts each, max 15)
  const conversionBonus = Math.min(15, data.conversionCount * 5);

  // 4. Recency (signal in last 7 days)
  const recencyBonus = data.hasRecentSignal ? 10 : 0;

  // 5. Signal diversity (1 pt per unique type, max 5)
  const diversityBonus = Math.min(5, data.signalTypeCount);

  const total = base + hotLeadBonus + conversionBonus + recencyBonus + diversityBonus;
  return Math.min(100, Math.max(0, total));
}

// ── DB helpers ────────────────────────────────────────────────────────────────

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

// ── Score a single fan profile ────────────────────────────────────────────────

export async function scoreFanProfile(fanProfileId: string): Promise<LeadScoreResult | null> {
  const [profileRes, hotLeadRes, convRes, signalRes] = await Promise.all([
    // Profile
    db().from("fan_profiles")
      .select("id, platform, username, display_name, superfan_score")
      .eq("id", fanProfileId)
      .single(),

    // Hot lead check
    db().from("hot_leads")
      .select("id", { count: "exact", head: true })
      .eq("fan_profile_id", fanProfileId),

    // Conversion count (stream_events fan_id = fan.id, but we need the fans table id)
    // fan_profiles doesn't directly link to fans — link via platform/username through
    // comments_raw → stream_events is complex; use signal count as proxy
    db().from("fan_signals")
      .select("signal_type")
      .eq("fan_profile_id", fanProfileId)
      .limit(100),

    // Recent signal (last 7 days)
    db().from("fan_signals")
      .select("signal_type", { count: "exact" })
      .eq("fan_profile_id", fanProfileId)
      .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
  ]);

  if (profileRes.error || !profileRes.data) return null;
  const profile = profileRes.data;

  const isHotLead       = (hotLeadRes.count ?? 0) > 0;
  const signals         = (signalRes.data ?? []) as Array<{ signal_type: string }>;
  const recentSignals   = (convRes.data   ?? []) as Array<{ signal_type: string }>;
  const signalTypes     = new Set(signals.map(s => s.signal_type));
  const hasRecentSignal = recentSignals.length > 0;

  // Use total signal count as conversion proxy (signals suggest intent)
  const intentSignals = signals.filter(
    s => s.signal_type === "GROWTH_HYPE" || s.signal_type === "SHARE_RECOMMENDATION",
  ).length;

  const score = computeScore({
    superfanScore:   profile.superfan_score ?? 0,
    isHotLead,
    conversionCount: intentSignals,
    hasRecentSignal,
    signalTypeCount: signalTypes.size,
  });

  const tier = getScoreTier(score);

  return {
    fanProfileId:      profile.id,
    platform:          profile.platform,
    username:          profile.username,
    displayName:       profile.display_name,
    leadScore:         score,
    scoreTier:         tier,
    superfanScore:     profile.superfan_score ?? 0,
    isHotLead,
    conversionCount:   intentSignals,
    hasRecentSignal,
    signalTypeCount:   signalTypes.size,
    recommendedAction: getTierAction(tier),
  };
}

// ── Batch score all fan profiles ──────────────────────────────────────────────

export async function scoreAllFanProfiles(limit = 500): Promise<LeadScoreResult[]> {
  const { data: profiles, error } = await db()
    .from("fan_profiles")
    .select("id")
    .order("updated_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`scoreAllFanProfiles: profiles fetch failed: ${error.message}`);

  const results: LeadScoreResult[] = [];
  for (const p of profiles ?? []) {
    const result = await scoreFanProfile(p.id);
    if (result) results.push(result);
  }

  results.sort((a, b) => b.leadScore - a.leadScore);
  return results;
}
