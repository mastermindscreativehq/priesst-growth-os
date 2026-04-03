import { supabase } from "../../config/supabase";

export interface NurtureLogEntry {
  id?:          string;
  fan_id:       string;
  sequence_key: string;
  step_key:     string;
  variant_key?: string;   // A/B variant — "v0", "v1", etc. (null = base message)
  message:      string;
  delivered_at?: string;
  status:       "sent" | "failed" | "skipped";
  // joined fan fields (present when fetched from Supabase with select)
  fans?: { first_name: string | null; last_name: string | null; username: string | null } | null;
}

// In-memory fallback when Supabase is not configured or nurture_logs table doesn't exist yet
const inMemoryLogs: NurtureLogEntry[] = [];

export async function logNurtureStep(entry: NurtureLogEntry): Promise<void> {
  if (!supabase) {
    inMemoryLogs.unshift({
      ...entry,
      id:           `mem_${Date.now()}`,
      delivered_at: new Date().toISOString(),
    });
    if (inMemoryLogs.length > 500) inMemoryLogs.pop();
    console.log(`[Nurture] Log stored in-memory (no Supabase): ${entry.sequence_key} ${entry.step_key} → ${entry.status}`);
    return;
  }

  const { error } = await supabase.from("nurture_logs").insert([{
    fan_id:       entry.fan_id,
    sequence_key: entry.sequence_key,
    step_key:     entry.step_key,
    variant_key:  entry.variant_key ?? null,
    message:      entry.message,
    status:       entry.status,
  }]);

  if (error) {
    // Table may not exist yet — fall back to in-memory so logs aren't lost
    console.error("[Nurture] Supabase log write failed (run migration 002?):", error.message);
    inMemoryLogs.unshift({
      ...entry,
      id:           `mem_${Date.now()}`,
      delivered_at: new Date().toISOString(),
    });
    if (inMemoryLogs.length > 500) inMemoryLogs.pop();
  }
}

export async function getNurtureLogs(limit = 50): Promise<NurtureLogEntry[]> {
  if (!supabase) return inMemoryLogs.slice(0, limit);

  const { data, error } = await supabase
    .from("nurture_logs")
    .select("*, fans(first_name, last_name, username)")
    .order("delivered_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[Nurture] Failed to fetch nurture logs:", error.message);
    return inMemoryLogs.slice(0, limit);
  }

  return (data ?? []) as NurtureLogEntry[];
}

export async function getNurtureStats(): Promise<{
  totalSent:      number;
  bySequence:     Record<string, number>;
  recentActivity: NurtureLogEntry[];
}> {
  const logs = await getNurtureLogs(200);

  const bySequence: Record<string, number> = {};
  let totalSent = 0;

  for (const log of logs) {
    if (log.status === "sent") {
      totalSent++;
      bySequence[log.sequence_key] = (bySequence[log.sequence_key] ?? 0) + 1;
    }
  }

  return { totalSent, bySequence, recentActivity: logs.slice(0, 10) };
}
