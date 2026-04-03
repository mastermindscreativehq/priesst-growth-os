/**
 * Lead Triggers Service — score-based action dispatch wired to real outreach.
 *
 * Trigger rules (fires when tier upgrades or lead is new):
 *   vip  (80-100): vip_personal      → Telegram personal message from PRIESST
 *   hot  (60-79):  hot_ambassador    → Telegram ambassador invite
 *   warm (30-59):  warm_invite       → Telegram community invite + capture link
 *   cold (0-29):   monitor           → no action
 *
 * Idempotent: a lead already in "contacted" or higher won't be re-triggered
 * unless their tier has upgraded since last outreach.
 */

import { supabase } from "../../config/supabase";
import { sendLeadOutreach } from "../outreach/outreach.service";
import type { ScoreTier } from "./lead-scoring.service";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface TriggerResult {
  leadId:      string;
  platform:    string;
  username:    string;
  tier:        ScoreTier;
  action:      string;
  triggered:   boolean;
  skipReason?: string;
  outreach?:   {
    channel:     string;
    status:      string;
    captureLink: string | null;
  };
}

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

// ── Execute trigger for a single lead row ─────────────────────────────────────

async function executeTrigger(lead: {
  id:                 string;
  platform:           string;
  username:           string;
  display_name:       string | null;
  lead_score:         number;
  score_tier:         string;
  status:             string;
  action_taken:       string | null;
  recommended_action: string | null;
  fan_profiles:       { source_song: string | null } | null;
}): Promise<TriggerResult> {
  const tier   = lead.score_tier as ScoreTier;
  const action = lead.recommended_action ?? "monitor";

  // No action for cold leads
  if (tier === "cold") {
    return { leadId: lead.id, platform: lead.platform, username: lead.username, tier, action: "monitor", triggered: false, skipReason: "cold_lead" };
  }

  // Skip if already contacted at this action level
  if (lead.action_taken === action && lead.status !== "new") {
    return { leadId: lead.id, platform: lead.platform, username: lead.username, tier, action, triggered: false, skipReason: "already_actioned" };
  }

  // Send real outreach
  const result = await sendLeadOutreach({
    id:           lead.id,
    platform:     lead.platform,
    username:     lead.username,
    display_name: lead.display_name,
    score_tier:   lead.score_tier,
    lead_score:   lead.lead_score,
    source_song:  lead.fan_profiles?.source_song ?? null,
  });

  if (result.message === "already_sent") {
    return { leadId: lead.id, platform: lead.platform, username: lead.username, tier, action, triggered: false, skipReason: "outreach_already_sent" };
  }

  return {
    leadId:    lead.id,
    platform:  lead.platform,
    username:  lead.username,
    tier,
    action,
    triggered: true,
    outreach: {
      channel:     result.channel,
      status:      result.status,
      captureLink: result.captureLink,
    },
  };
}

// ── Batch trigger cycle ───────────────────────────────────────────────────────

export async function runTriggerCycle(): Promise<{
  processed: number;
  triggered: number;
  skipped:   number;
}> {
  const { data: leads, error } = await db()
    .from("leads")
    .select(`
      id, platform, username, display_name, lead_score, score_tier,
      status, action_taken, recommended_action,
      fan_profiles (source_song)
    `)
    .neq("score_tier", "cold")
    .order("lead_score", { ascending: false })
    .limit(200);

  if (error) {
    console.error("[LeadTrigger] Fetch failed:", error.message);
    return { processed: 0, triggered: 0, skipped: 0 };
  }

  let triggered = 0;
  let skipped   = 0;

  for (const lead of leads ?? []) {
    const shaped = {
      ...lead,
      fan_profiles: Array.isArray(lead.fan_profiles) ? (lead.fan_profiles[0] ?? null) : (lead.fan_profiles ?? null),
    };
    const result = await executeTrigger(shaped as unknown as Parameters<typeof executeTrigger>[0]);
    if (result.triggered) triggered++;
    else                  skipped++;
  }

  const total = (leads ?? []).length;
  console.log(`[LeadTrigger] Cycle — processed=${total} triggered=${triggered} skipped=${skipped}`);
  return { processed: total, triggered, skipped };
}

// ── Single lead trigger ───────────────────────────────────────────────────────

export async function triggerLeadById(leadId: string): Promise<TriggerResult | null> {
  const { data: lead, error } = await db()
    .from("leads")
    .select(`
      id, platform, username, display_name, lead_score, score_tier,
      status, action_taken, recommended_action,
      fan_profiles (source_song)
    `)
    .eq("id", leadId)
    .single();

  if (error || !lead) return null;
  const shaped = {
    ...lead,
    fan_profiles: Array.isArray(lead.fan_profiles) ? (lead.fan_profiles[0] ?? null) : (lead.fan_profiles ?? null),
  };
  return executeTrigger(shaped as unknown as Parameters<typeof executeTrigger>[0]);
}

// ── Upgraded-tier detector ────────────────────────────────────────────────────

export async function getLeadsWithUpgradedTier() {
  const { data, error } = await db()
    .from("leads")
    .select("id, platform, username, lead_score, score_tier, recommended_action, action_taken, status")
    .neq("score_tier", "cold")
    .order("lead_score", { ascending: false })
    .limit(100);

  if (error) return [];

  return (data ?? []).filter(
    (l: { action_taken: string | null; recommended_action: string | null }) =>
      l.action_taken !== l.recommended_action,
  );
}
