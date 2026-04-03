import { supabase } from "../../config/supabase";
import { Fan, CaptureFanInput, FanFilters, FanSummary } from "./fan.types";

// ── Capture (insert or upsert) ────────────────────────────────────────────────

export async function captureFan(input: CaptureFanInput): Promise<Fan> {
  if (!supabase) {
    console.warn("⚠️ Supabase not initialized — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
    throw new Error("Supabase not configured — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  }

  const fanData = {
    username:          input.username          ?? null,
    telegram_user_id:  input.telegramUserId    ?? null,
    first_name:        input.firstName         ?? null,
    last_name:         input.lastName          ?? null,
    source_platform:   input.sourcePlatform    ?? null,
    source_signal_id:  input.sourceSignalId    ?? null,
    source_content_id: input.sourceContentId   ?? null,
    entry_keyword:     input.entryKeyword       ?? null,
    emotional_angle:   input.emotionalAngle    ?? null,
    notes:             input.notes             ?? null,
    last_active_at:    new Date().toISOString(),
  };

  console.log("[FanService] Attempting fan capture:", JSON.stringify(fanData, null, 2));

  // If telegram_user_id present: upsert (one row per Telegram account)
  if (input.telegramUserId) {
    const { data, error } = await supabase
      .from("fans")
      .upsert([fanData], { onConflict: "telegram_user_id" })
      .select()
      .single();

    if (error) {
      console.error("❌ SUPABASE UPSERT ERROR:", error);
      throw new Error(`Fan upsert failed: ${error.message}`);
    }

    console.log("✅ Fan saved (upsert):", data);
    return data as Fan;
  }

  // No Telegram ID: plain insert (each submission is a new lead)
  const { data, error } = await supabase
    .from("fans")
    .insert([fanData])
    .select()
    .single();

  if (error) {
    console.error("❌ SUPABASE INSERT ERROR:", error);
    throw new Error(`Fan insert failed: ${error.message}`);
  }

  console.log("✅ Fan saved:", data);
  return data as Fan;
}

// ── List fans with optional filters ──────────────────────────────────────────

export async function listFans(filters: FanFilters = {}): Promise<Fan[]> {
  if (!supabase) {
    console.warn("⚠️ Supabase not initialized — returning empty fan list");
    return [];
  }

  let query = supabase
    .from("fans")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (filters.sourcePlatform) query = query.eq("source_platform", filters.sourcePlatform);
  if (filters.entryKeyword)   query = query.ilike("entry_keyword", filters.entryKeyword);
  if (filters.status)         query = query.eq("status", filters.status);

  const { data, error } = await query;

  if (error) {
    console.error("❌ SUPABASE LIST ERROR:", error);
    throw new Error(`Fan list failed: ${error.message}`);
  }

  return (data ?? []) as Fan[];
}

// ── Summary aggregation ───────────────────────────────────────────────────────

export async function getFanSummary(): Promise<FanSummary> {
  if (!supabase) {
    console.warn("⚠️ Supabase not initialized — returning empty fan summary");
    return { totalFans: 0, byPlatform: {}, byKeyword: {}, byEmotionalAngle: {} };
  }

  const { data, error } = await supabase
    .from("fans")
    .select("source_platform, entry_keyword, emotional_angle");

  if (error) {
    console.error("❌ SUPABASE SUMMARY ERROR:", error);
    throw new Error(`Fan summary failed: ${error.message}`);
  }

  const rows = data ?? [];
  const byPlatform:       Record<string, number> = {};
  const byKeyword:        Record<string, number> = {};
  const byEmotionalAngle: Record<string, number> = {};

  for (const row of rows) {
    if (row.source_platform) {
      byPlatform[row.source_platform] = (byPlatform[row.source_platform] ?? 0) + 1;
    }
    if (row.entry_keyword) {
      const k = row.entry_keyword.toUpperCase();
      byKeyword[k] = (byKeyword[k] ?? 0) + 1;
    }
    if (row.emotional_angle) {
      byEmotionalAngle[row.emotional_angle] = (byEmotionalAngle[row.emotional_angle] ?? 0) + 1;
    }
  }

  return { totalFans: rows.length, byPlatform, byKeyword, byEmotionalAngle };
}
