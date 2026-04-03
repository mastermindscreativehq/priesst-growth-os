/**
 * Apify YouTube ingestion scheduler.
 *
 * Runs every 30 minutes:
 *   For each PRIESST discovery query → ingestYouTubeFromApify()
 *
 * Strategy (mirrors optimization/scheduler.service.ts):
 *   - If Redis is available: BullMQ repeating job "youtube-ingest-apify"
 *     (survives restarts, no duplicate runs across instances).
 *   - If Redis is unavailable: setInterval fallback (zero dependencies).
 *
 * Duplicate-run protection:
 *   A boolean lock prevents a second cycle starting while one is in progress.
 *
 * Failure isolation:
 *   Each query is independently try/caught — one failure does not stop the rest.
 *
 * On startup:
 *   One immediate cycle fires so data is fresh without waiting 30 minutes.
 */

import { env } from "../../config/env";
import { getRedis } from "../../config/redis";
import { ingestYouTubeFromApify } from "../../services/ingestion.service";
import { PRIESST_DISCOVERY_QUERIES } from "./providers/youtube.provider";

const QUEUE_NAME  = "youtube-ingest-apify";
const INTERVAL_MS = 30 * 60_000;   // 30 minutes
const MAX_COMMENTS_PER_QUERY = 100;

let running       = false;         // duplicate-run lock
let fallbackTimer: NodeJS.Timeout | null = null;

// ── Core cycle ────────────────────────────────────────────────────────────────

async function runApifyCycle(): Promise<void> {
  if (running) {
    console.log("[ApifyScheduler] Previous cycle still running — skipping this tick");
    return;
  }

  running = true;
  console.log(`[ApifyScheduler] Cycle starting — ${PRIESST_DISCOVERY_QUERIES.length} quer(ies)`);

  let totalInserted = 0;
  let totalSkipped  = 0;
  let totalFailed   = 0;

  for (const query of PRIESST_DISCOVERY_QUERIES) {
    try {
      const result = await ingestYouTubeFromApify(query, MAX_COMMENTS_PER_QUERY);
      totalInserted += result.inserted;
      totalSkipped  += result.skipped;
      totalFailed   += result.failed;
      console.log(
        `[ApifyScheduler] query="${query}" — ` +
        `fetched=${result.fetched} inserted=${result.inserted} ` +
        `skipped=${result.skipped} failed=${result.failed}`,
      );
    } catch (err) {
      console.error(
        `[ApifyScheduler] query="${query}" error:`,
        (err as Error).message,
      );
    }
  }

  running = false;
  console.log(
    `[ApifyScheduler] Cycle complete — ` +
    `inserted=${totalInserted} skipped=${totalSkipped} failed=${totalFailed}`,
  );
}

// ── BullMQ scheduler ──────────────────────────────────────────────────────────

async function startBullMQApifyScheduler(): Promise<boolean> {
  try {
    const { Queue, Worker } = await import("bullmq");
    const redis = getRedis();
    if (!redis) return false;

    const connection = {
      host: new URL(env.redisUrl.replace("redis://", "http://")).hostname,
      port: Number(new URL(env.redisUrl.replace("redis://", "http://")).port) || 6379,
    };

    const queue = new Queue(QUEUE_NAME, { connection });

    // Clear stale repeatable jobs from previous runs to prevent duplicates
    const repeatables = await queue.getRepeatableJobs();
    for (const job of repeatables) {
      await queue.removeRepeatableByKey(job.key);
    }

    // Add the repeating job — job.data carries the query array for manual triggers
    await queue.add(
      "youtube-ingest-apify",
      { queries: PRIESST_DISCOVERY_QUERIES },
      { repeat: { every: INTERVAL_MS } },
    );

    const worker = new Worker(
      QUEUE_NAME,
      async (job) => {
        // Manual triggers may override the query list via job.data.query or job.data.queries
        if (job.data?.query && typeof job.data.query === "string") {
          await ingestYouTubeFromApify(job.data.query, job.data.maxComments ?? MAX_COMMENTS_PER_QUERY);
        } else {
          await runApifyCycle();
        }
      },
      { connection },
    );

    worker.on("failed", (_job, err) => {
      console.error("[ApifyScheduler] BullMQ job failed:", err.message);
    });

    worker.on("completed", (job) => {
      console.log(`[ApifyScheduler] BullMQ job completed — id=${job.id}`);
    });

    console.log(`[ApifyScheduler] BullMQ queue "${QUEUE_NAME}" — every ${INTERVAL_MS / 60_000} min`);
    return true;
  } catch (err) {
    console.warn(
      "[ApifyScheduler] BullMQ init failed, using setInterval fallback:",
      (err as Error).message,
    );
    return false;
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Start the Apify ingestion scheduler. Fires immediately on boot, then repeats every 30 min. */
export async function startApifyIngestScheduler(): Promise<void> {
  // Fire one immediate cycle — don't wait for the first tick
  runApifyCycle();

  const usedBullMQ = await startBullMQApifyScheduler();

  if (!usedBullMQ) {
    fallbackTimer = setInterval(() => {
      runApifyCycle();
    }, INTERVAL_MS);
    console.log(`[ApifyScheduler] setInterval fallback — every ${INTERVAL_MS / 60_000} min`);
  }
}

export function stopApifyIngestScheduler(): void {
  if (fallbackTimer) {
    clearInterval(fallbackTimer);
    fallbackTimer = null;
  }
}
