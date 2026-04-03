import { supabase } from "../../config/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

export type HotLeadSignal = {
  fan_profile_id:        string;
  classified_comment_id: string;
  signal_type:           string;
  sentiment:             string;
  intensity:             string;
};

const HOT_LEAD_CATEGORIES = new Set(["GROWTH_HYPE", "SHARE_RECOMMENDATION"]);

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

// ── Detect and insert hot leads from a batch of just-inserted signals ─────────

export async function detectHotLeads(signals: HotLeadSignal[]): Promise<number> {
  const eligible = signals.filter(
    s =>
      s.sentiment  === "POSITIVE" &&
      s.intensity  === "HIGH"     &&
      HOT_LEAD_CATEGORIES.has(s.signal_type),
  );

  if (!eligible.length) return 0;

  const rows = eligible.map(s => ({
    fan_profile_id:    s.fan_profile_id,
    source_comment_id: s.classified_comment_id,
    reason:            `${s.signal_type} / ${s.sentiment} / ${s.intensity}`,
  }));

  // ON CONFLICT DO NOTHING via ignoreDuplicates = true
  const { data, error } = await db()
    .from("hot_leads")
    .upsert(rows, { onConflict: "fan_profile_id,source_comment_id", ignoreDuplicates: true })
    .select("id");

  if (error) {
    console.error("[HotLeads] Insert failed:", error.message);
    return 0;
  }

  return (data ?? []).length;
}

// ── Query: latest hot leads with fan profile + comment details ────────────────

export async function getHotLeads(limit = 50) {
  const safeLimit = Math.min(limit, 200);

  const { data, error } = await db()
    .from("hot_leads")
    .select(`
      id,
      reason,
      created_at,
      fan_profiles (
        id,
        platform,
        username,
        display_name,
        superfan_score
      ),
      comments_classified (
        id,
        category,
        sentiment,
        intensity,
        mentioned_song,
        action_signal
      )
    `)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) throw new Error(`getHotLeads failed: ${error.message}`);
  return data ?? [];
}
