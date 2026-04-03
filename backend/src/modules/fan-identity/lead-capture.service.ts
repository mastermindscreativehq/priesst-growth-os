import { supabase } from "../../config/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

export type LeadQueueInput = {
  fan_profile_id:    string;
  source_comment_id: string;
  source_platform:   string;
  trigger_type:      string;
  intensity:         string;
  superfan_score:    number;
};

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

// ── Action routing: deterministic, based only on stored classified data ───────

function getRecommendedActions(input: LeadQueueInput): string[] {
  const actions: string[] = [];

  if (input.trigger_type === "GROWTH_HYPE" && input.intensity === "HIGH") {
    actions.push("personal_reply");
  }
  if (input.trigger_type === "SHARE_RECOMMENDATION") {
    actions.push("ambassador_invite");
  }
  if (input.trigger_type === "DISCOVERY") {
    actions.push("community_invite");
  }
  if (input.superfan_score >= 100) {
    actions.push("vip_offer");
  }

  return actions;
}

// ── Queue: insert eligible actions, skip duplicates ───────────────────────────

export async function queueLeadActions(inputs: LeadQueueInput[]): Promise<number> {
  const rows: Record<string, unknown>[] = [];
  const now = new Date().toISOString();

  for (const input of inputs) {
    const actions = getRecommendedActions(input);
    for (const action of actions) {
      rows.push({
        fan_profile_id:     input.fan_profile_id,
        source_comment_id:  input.source_comment_id,
        source_platform:    input.source_platform,
        trigger_type:       input.trigger_type,
        recommended_action: action,
        status:             "pending",
        created_at:         now,
        updated_at:         now,
      });
    }
  }

  if (!rows.length) return 0;

  const { data, error } = await db()
    .from("lead_capture_queue")
    .upsert(rows, {
      onConflict:       "fan_profile_id,source_comment_id,recommended_action",
      ignoreDuplicates: true,
    })
    .select("id");

  if (error) {
    console.error("[LeadCapture] Insert failed:", error.message);
    return 0;
  }

  return (data ?? []).length;
}

// ── Query: list queue items, optional status filter ───────────────────────────

export async function getLeadQueue(status?: string) {
  let query = db()
    .from("lead_capture_queue")
    .select(`
      id,
      source_platform,
      trigger_type,
      recommended_action,
      status,
      destination_type,
      destination_value,
      created_at,
      updated_at,
      fan_profiles (
        id,
        platform,
        username,
        display_name,
        superfan_score
      )
    `)
    .order("created_at", { ascending: false })
    .limit(200);

  if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) throw new Error(`getLeadQueue failed: ${error.message}`);
  return data ?? [];
}

// ── Mutation: mark a queue item as completed or failed ────────────────────────

export async function markLeadStatus(id: string, status: "completed" | "failed"): Promise<void> {
  const { error } = await db()
    .from("lead_capture_queue")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) throw new Error(`markLeadStatus failed: ${error.message}`);
}

// ── Summary counts for dashboard cards ───────────────────────────────────────

export async function getLeadQueueSummary() {
  const [hotLeadsRes, pendingRes, superfansRes, ambassadorRes] = await Promise.all([
    db().from("hot_leads").select("id",          { count: "exact", head: true }),
    db().from("lead_capture_queue").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db().from("fan_profiles").select("id",       { count: "exact", head: true }).gte("superfan_score", 100),
    db().from("lead_capture_queue").select("id", { count: "exact", head: true })
      .eq("recommended_action", "ambassador_invite")
      .eq("status", "pending"),
  ]);

  return {
    totalHotLeads:        hotLeadsRes.count    ?? 0,
    pendingLeadActions:   pendingRes.count     ?? 0,
    superfans:            superfansRes.count   ?? 0,
    ambassadorCandidates: ambassadorRes.count  ?? 0,
  };
}
