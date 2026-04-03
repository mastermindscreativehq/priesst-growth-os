import { supabase } from "../../config/supabase";
import { TrackStreamEventInput, StreamEvent, ConversionSummary } from "./conversion.types";

// ── Track a stream / click event ──────────────────────────────────────────────

export async function trackStreamEvent(input: TrackStreamEventInput): Promise<StreamEvent> {
  if (!supabase) {
    throw new Error("Supabase not configured — set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  }

  const { data, error } = await supabase
    .from("stream_events")
    .insert([{
      fan_id:           input.fanId          ?? null,
      source_platform:  input.sourcePlatform ?? null,
      entry_keyword:    input.entryKeyword   ?? null,
      sequence_key:     input.sequenceKey    ?? null,
      step_key:         input.stepKey        ?? null,
      destination:      input.destination,
      destination_type: input.destinationType,
      song_key:         input.songKey        ?? null,
      notes:            input.notes          ?? null,
    }])
    .select()
    .single();

  if (error) {
    console.error("[Conversion] Supabase insert error:", error);
    throw new Error(`Stream event tracking failed: ${error.message}`);
  }

  console.log(`[Conversion] ✅ Event tracked: fan=${input.fanId ?? "anon"} → ${input.destination} song=${input.songKey ?? "—"} seq=${input.sequenceKey ?? "—"}`);
  return data as StreamEvent;
}

// ── Aggregated summary ────────────────────────────────────────────────────────

export async function getConversionSummary(): Promise<ConversionSummary> {
  if (!supabase) {
    return { totalEvents: 0, byDestination: {}, bySong: {}, bySequence: {}, byKeyword: {}, topFans: [] };
  }

  const { data, error } = await supabase
    .from("stream_events")
    .select("*, fans(id, first_name, last_name, username)")
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    console.error("[Conversion] Summary fetch error:", error);
    throw new Error(`Conversion summary failed: ${error.message}`);
  }

  const rows  = data ?? [];
  const byDestination: Record<string, number> = {};
  const bySong:        Record<string, number> = {};
  const bySequence:    Record<string, number> = {};
  const byKeyword:     Record<string, number> = {};
  const fanCounts:     Record<string, { name: string; events: number }> = {};

  for (const row of rows) {
    if (row.destination)  byDestination[row.destination]   = (byDestination[row.destination]  ?? 0) + 1;
    if (row.song_key)     bySong[row.song_key]             = (bySong[row.song_key]            ?? 0) + 1;
    if (row.sequence_key) bySequence[row.sequence_key]     = (bySequence[row.sequence_key]    ?? 0) + 1;
    if (row.entry_keyword) byKeyword[row.entry_keyword]    = (byKeyword[row.entry_keyword]    ?? 0) + 1;

    if (row.fan_id) {
      if (!fanCounts[row.fan_id]) {
        const f    = row.fans as { first_name?: string; last_name?: string; username?: string } | null;
        const name = f?.first_name
          ? `${f.first_name}${f.last_name ? " " + f.last_name : ""}`
          : f?.username ? `@${f.username}` : `fan_${(row.fan_id as string).slice(0, 6)}`;
        fanCounts[row.fan_id] = { name, events: 0 };
      }
      fanCounts[row.fan_id].events++;
    }
  }

  const topFans = Object.entries(fanCounts)
    .map(([fanId, { name, events }]) => ({ fanId, name, events }))
    .sort((a, b) => b.events - a.events)
    .slice(0, 10);

  return { totalEvents: rows.length, byDestination, bySong, bySequence, byKeyword, topFans };
}
