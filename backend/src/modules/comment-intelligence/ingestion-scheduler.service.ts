/**
 * Ingestion scheduler — runs every 20 minutes:
 *   1. YouTube full-run (default PRIESST queries)
 *   2. Classify up to 50 unprocessed comments
 *
 * Duplicate-run protection: a boolean lock prevents a second cycle from
 * starting while one is already in progress (relevant when the server is
 * slow or YouTube/Claude APIs are busy).
 *
 * Failure isolation: each step is wrapped independently so a YouTube error
 * does not prevent classify from running, and the scheduler never crashes.
 */

import { ingestYouTubeFullRun } from "./comments-ingest.service";
import { classifyUnprocessed } from "./classifier.service";

const INTERVAL_MS = 20 * 60 * 1_000; // 20 minutes
const CLASSIFY_LIMIT = 50;

let running  = false;           // duplicate-run lock
let timer: NodeJS.Timeout | null = null;

// ── Core cycle ────────────────────────────────────────────────────────────────

async function runIngestionCycle(): Promise<void> {
  if (running) {
    console.log("[IngestionScheduler] Previous cycle still running — skipping this tick");
    return;
  }

  running = true;
  console.log("[IngestionScheduler] Cycle starting...");

  // Step 1: YouTube full-run
  let ingestResult: Awaited<ReturnType<typeof ingestYouTubeFullRun>> | null = null;
  try {
    ingestResult = await ingestYouTubeFullRun(); // uses PRIESST_DISCOVERY_QUERIES + defaults
    console.log(
      `[IngestionScheduler] YouTube done — ` +
      `videos=${ingestResult.videoCount} ` +
      `scraped=${ingestResult.scraped} ` +
      `imported=${ingestResult.imported} ` +
      `skipped=${ingestResult.skipped}`,
    );
  } catch (err) {
    console.error("[IngestionScheduler] YouTube full-run error:", (err as Error).message);
  }

  // Step 2: Classify (runs even if ingest failed — there may be leftover unprocessed rows)
  try {
    const classifyResult = await classifyUnprocessed(CLASSIFY_LIMIT);
    console.log(
      `[IngestionScheduler] Classify done — ` +
      `processed=${classifyResult.processed} ` +
      `classified=${classifyResult.classified} ` +
      `failed=${classifyResult.failed}`,
    );
  } catch (err) {
    console.error("[IngestionScheduler] Classify error:", (err as Error).message);
  }

  running = false;
  console.log("[IngestionScheduler] Cycle complete.");
}

// ── Public API ────────────────────────────────────────────────────────────────

/** Start the ingestion scheduler. Fires one immediate cycle then repeats every 20 min. */
export function startIngestionScheduler(): void {
  if (timer) return; // already started

  // Fire immediately so data is fresh on boot
  runIngestionCycle();

  timer = setInterval(() => {
    runIngestionCycle();
  }, INTERVAL_MS);

  console.log(`[IngestionScheduler] Started — every ${INTERVAL_MS / 60_000} min`);
}

export function stopIngestionScheduler(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
