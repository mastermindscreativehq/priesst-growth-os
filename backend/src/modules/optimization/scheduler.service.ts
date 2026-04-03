/**
 * Autonomous optimization scheduler.
 *
 * Strategy:
 *   - If Redis is available: BullMQ repeating job (survives restarts, no duplicate
 *     runs if multiple instances start).
 *   - If Redis is unavailable: setInterval fallback (zero dependencies).
 *
 * On startup it fires one immediate cycle so data is fresh without waiting for the
 * first tick.
 *
 * Each cycle:
 *   1. refreshVariantCache()   — recomputes winners, persists to variant_performance
 *   2. runOptimizationCycle()  — keyword alerts, high-intent fan VIP messages
 */
import { env } from "../../config/env";
import { getRedis } from "../../config/redis";
import { runOptimizationCycle } from "./optimization.service";
import { refreshVariantCache } from "./variant-cache.service";

const QUEUE_NAME  = "optimization";
let fallbackTimer: NodeJS.Timeout | null = null;

// ── Core cycle ────────────────────────────────────────────────────────────────

async function runCycle(): Promise<void> {
  console.log("[Scheduler] Auto-optimization cycle starting...");
  try {
    await refreshVariantCache();
    const result = await runOptimizationCycle();
    console.log(
      `[Scheduler] Cycle complete — ` +
      `high-intent: ${result.highIntentResult.triggered.length}, ` +
      `alerts: ${result.alertsSent.length}, ` +
      `best keyword: ${result.trafficRecommendation.recommendedKeyword ?? "none"}`,
    );
  } catch (err) {
    console.error("[Scheduler] Cycle error:", (err as Error).message);
  }
}

// ── BullMQ scheduler ──────────────────────────────────────────────────────────

async function startBullMQScheduler(intervalMs: number): Promise<boolean> {
  try {
    // Dynamic import so the module loads even if BullMQ types fail to resolve
    const { Queue, Worker } = await import("bullmq");
    const redis = getRedis();
    if (!redis) return false;

    // BullMQ needs its own connections — recreate from the same URL
    const connection = { host: new URL(env.redisUrl.replace("redis://", "http://")).hostname,
                         port: Number(new URL(env.redisUrl.replace("redis://", "http://")).port) || 6379 };

    const queue = new Queue(QUEUE_NAME, { connection });

    // Remove stale repeatable jobs from previous runs to avoid duplicates
    const repeatables = await queue.getRepeatableJobs();
    for (const job of repeatables) {
      await queue.removeRepeatableByKey(job.key);
    }

    await queue.add("optimize", {}, { repeat: { every: intervalMs } });

    const worker = new Worker(QUEUE_NAME, async () => runCycle(), { connection });
    worker.on("failed", (_job, err) => {
      console.error("[Scheduler] BullMQ job failed:", err.message);
    });

    console.log(`[Scheduler] BullMQ repeating job — every ${env.optimizationIntervalMs / 60_000} min`);
    return true;
  } catch (err) {
    console.warn("[Scheduler] BullMQ init failed, using setInterval fallback:", (err as Error).message);
    return false;
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function startScheduler(): Promise<void> {
  const intervalMs = env.optimizationIntervalMs;

  // Fire immediately — don't make users wait for the first scheduled tick
  runCycle();

  const usedBullMQ = await startBullMQScheduler(intervalMs);

  if (!usedBullMQ) {
    fallbackTimer = setInterval(() => {
      runCycle();
    }, intervalMs);
    console.log(`[Scheduler] setInterval fallback — every ${env.optimizationIntervalMs / 60_000} min`);
  }
}

export function stopScheduler(): void {
  if (fallbackTimer) {
    clearInterval(fallbackTimer);
    fallbackTimer = null;
  }
}
