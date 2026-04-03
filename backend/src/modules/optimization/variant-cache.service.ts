/**
 * In-memory variant performance cache.
 *
 * Holds the best-performing variant key per variantPath (e.g. "KURIMA/1_welcome" → "v1").
 * Refreshed by the scheduler. Marked stale when a new stream_event is recorded.
 * On startup, warmed from the variant_performance Supabase table so the cache
 * survives server restarts without a full Supabase scan.
 */
import { supabase } from "../../config/supabase";
import { getVariantPerformance } from "./variant.service";

// variantPath → winning variant key
const cache: Record<string, string> = {};
let lastRefreshed: Date | null = null;
let stale = true;

// ── Read helpers ──────────────────────────────────────────────────────────────

export function isCacheStale(): boolean {
  return stale;
}

export function getCacheLastRefreshed(): Date | null {
  return lastRefreshed;
}

/** Returns the cached winning variant key for a path, or null if unknown. */
export function getCachedVariantKey(path: string): string | null {
  return cache[path] ?? null;
}

// ── Write helpers ─────────────────────────────────────────────────────────────

/** Mark cache stale — call after any new stream_event is inserted. */
export function invalidateVariantCache(): void {
  stale = true;
}

// ── Startup warm ──────────────────────────────────────────────────────────────

/**
 * Populate cache from the variant_performance table.
 * Runs once on server start — fast DB read, no heavy aggregation.
 */
export async function warmCacheFromDB(): Promise<void> {
  if (!supabase) {
    console.log("[VariantCache] No Supabase — skipping warm");
    return;
  }

  try {
    const { data, error } = await supabase
      .from("variant_performance")
      .select("sequence_key, step_key, winning_variant");

    if (error) {
      // Table may not exist yet (migration 005 not run)
      console.warn("[VariantCache] Could not warm from DB (run migration 005?):", error.message);
      return;
    }

    const rows = data ?? [];
    for (const row of rows) {
      cache[`${row.sequence_key}/${row.step_key}`] = row.winning_variant;
    }

    if (rows.length > 0) {
      stale = false;
      lastRefreshed = new Date();
    }

    console.log(`[VariantCache] Warmed — ${rows.length} variant path(s) loaded from DB`);
  } catch (err) {
    console.error("[VariantCache] Warm error:", (err as Error).message);
  }
}

// ── Scheduler refresh ─────────────────────────────────────────────────────────

/**
 * Recompute winners from live Supabase data, update in-memory cache,
 * and persist to variant_performance for cross-restart memory.
 * Called by the scheduler on each cycle.
 */
export async function refreshVariantCache(): Promise<void> {
  console.log("[VariantCache] Refreshing from live data...");

  try {
    const performances = await getVariantPerformance();

    for (const perf of performances) {
      if (!perf.recommended) continue;
      cache[`${perf.sequenceKey}/${perf.stepKey}`] = perf.recommended;
    }

    // Persist winners so next restart doesn't need a full recompute
    if (supabase) {
      for (const perf of performances) {
        if (!perf.recommended) continue;
        const best = perf.variants.find(v => v.key === perf.recommended);
        if (!best) continue;

        const { error } = await supabase.from("variant_performance").upsert(
          {
            sequence_key:    perf.sequenceKey,
            step_key:        perf.stepKey,
            winning_variant: perf.recommended,
            sends:           best.sends,
            conversions:     best.conversions,
            conversion_rate: best.conversionRate,
            updated_at:      new Date().toISOString(),
          },
          { onConflict: "sequence_key,step_key" },
        );

        if (error) {
          console.warn("[VariantCache] Persist error (run migration 005?):", error.message);
        }
      }
    }

    lastRefreshed = new Date();
    stale = false;

    console.log(`[VariantCache] Refreshed — ${performances.length} path(s) cached`);
  } catch (err) {
    console.error("[VariantCache] Refresh error:", (err as Error).message);
  }
}
