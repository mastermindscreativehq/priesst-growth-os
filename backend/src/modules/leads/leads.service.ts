/**
 * Leads Service — canonical lead record per (platform, username).
 *
 * A "lead" is a fan_profile that has been scored and entered the sales
 * lifecycle. This service upserts leads from scored fan profiles and
 * exposes CRUD for lifecycle management.
 */

import { supabase } from "../../config/supabase";
import {
  scoreFanProfile,
  scoreAllFanProfiles,
  getScoreTier,
  getTierAction,
  type LeadScoreResult,
  type ScoreHistoryEntry,
} from "./lead-scoring.service";

// ── Types ─────────────────────────────────────────────────────────────────────

export type LeadStatus = "new" | "contacted" | "qualified" | "converted" | "churned";

export interface LeadFilters {
  status?:    LeadStatus;
  tier?:      string;
  platform?:  string;
  minScore?:  number;
  limit?:     number;
}

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

// ── Upsert lead from a scored fan profile ─────────────────────────────────────

export async function upsertLead(scored: LeadScoreResult): Promise<string | null> {
  const now = new Date().toISOString();

  // Fetch existing lead to preserve status and score history
  const { data: existing } = await db()
    .from("leads")
    .select("id, status, score_history, lead_score")
    .eq("platform", scored.platform)
    .eq("username", scored.username)
    .maybeSingle();

  const prevScore = existing?.lead_score ?? null;
  const scoreHistory: ScoreHistoryEntry[] = existing?.score_history ?? [];

  // Only append to history if score changed
  if (prevScore !== null && prevScore !== scored.leadScore) {
    scoreHistory.push({
      score:    prevScore,
      tier:     getScoreTier(prevScore),
      scoredAt: now,
    });
    // Keep last 20 entries
    if (scoreHistory.length > 20) scoreHistory.splice(0, scoreHistory.length - 20);
  }

  const row = {
    fan_profile_id:     scored.fanProfileId,
    platform:           scored.platform,
    username:           scored.username,
    display_name:       scored.displayName,
    lead_score:         scored.leadScore,
    score_tier:         scored.scoreTier,
    score_history:      scoreHistory,
    last_scored_at:     now,
    trigger_type:       null as string | null,
    recommended_action: scored.recommendedAction,
    status:             existing?.status ?? "new",
    updated_at:         now,
  };

  const { data, error } = await db()
    .from("leads")
    .upsert(row, { onConflict: "platform,username" })
    .select("id")
    .single();

  if (error) {
    console.error("[Leads] Upsert failed:", error.message);
    return null;
  }
  return data?.id ?? null;
}

// ── Run scoring pipeline: score all profiles → upsert leads ──────────────────

export async function runLeadScoringPipeline(limit = 500): Promise<{
  scored:   number;
  upserted: number;
  errors:   number;
}> {
  console.log(`[LeadPipeline] Scoring up to ${limit} fan profiles...`);
  const results = await scoreAllFanProfiles(limit);

  let upserted = 0;
  let errors   = 0;

  for (const r of results) {
    const id = await upsertLead(r);
    if (id) upserted++;
    else    errors++;
  }

  console.log(`[LeadPipeline] Done — scored=${results.length} upserted=${upserted} errors=${errors}`);
  return { scored: results.length, upserted, errors };
}

// ── Extract leads from new comments batch ────────────────────────────────────
// Called after fan-identity processing to immediately create leads from new profiles

export async function extractLeadsFromNewProfiles(fanProfileIds: string[]): Promise<number> {
  if (!fanProfileIds.length) return 0;

  let created = 0;
  for (const id of fanProfileIds) {
    const scored = await scoreFanProfile(id);
    if (!scored) continue;
    // Only create leads for non-cold profiles
    if (scored.scoreTier === "cold" && scored.leadScore < 10) continue;
    const leadId = await upsertLead(scored);
    if (leadId) created++;
  }

  return created;
}

// ── Query: list leads with filters ───────────────────────────────────────────

export async function getLeads(filters: LeadFilters = {}) {
  const limit = Math.min(filters.limit ?? 100, 500);

  let query = db()
    .from("leads")
    .select("*")
    .order("lead_score", { ascending: false })
    .limit(limit);

  if (filters.status)   query = query.eq("status",     filters.status);
  if (filters.tier)     query = query.eq("score_tier", filters.tier);
  if (filters.platform) query = query.eq("platform",   filters.platform);
  if (filters.minScore !== undefined) {
    query = query.gte("lead_score", filters.minScore);
  }

  const { data, error } = await query;
  if (error) throw new Error(`getLeads failed: ${error.message}`);
  return data ?? [];
}

// ── Update lead lifecycle status ──────────────────────────────────────────────

export async function updateLeadStatus(
  id:     string,
  status: LeadStatus,
  notes?: string,
): Promise<void> {
  const { error } = await db()
    .from("leads")
    .update({
      status,
      notes:      notes ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) throw new Error(`updateLeadStatus failed: ${error.message}`);
}

// ── Record action taken on a lead ─────────────────────────────────────────────

export async function recordLeadAction(
  id:          string,
  actionTaken: string,
): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await db()
    .from("leads")
    .update({
      action_taken:    actionTaken,
      action_taken_at: now,
      updated_at:      now,
    })
    .eq("id", id);

  if (error) throw new Error(`recordLeadAction failed: ${error.message}`);
}

// ── Summary stats ─────────────────────────────────────────────────────────────

export async function getLeadSummary() {
  const [totalRes, tierRes, statusRes, recentRes] = await Promise.all([
    db().from("leads").select("id", { count: "exact", head: true }),
    db().from("leads").select("score_tier"),
    db().from("leads").select("status"),
    db().from("leads").select("id", { count: "exact", head: true })
      .gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
  ]);

  const tierCounts: Record<string, number> = { cold: 0, warm: 0, hot: 0, vip: 0 };
  for (const r of (tierRes.data ?? [])) {
    const t = r.score_tier as string;
    tierCounts[t] = (tierCounts[t] ?? 0) + 1;
  }

  const statusCounts: Record<string, number> = {};
  for (const r of (statusRes.data ?? [])) {
    const s = r.status as string;
    statusCounts[s] = (statusCounts[s] ?? 0) + 1;
  }

  return {
    total:        totalRes.count ?? 0,
    newThisWeek:  recentRes.count ?? 0,
    byTier:       tierCounts,
    byStatus:     statusCounts,
  };
}
