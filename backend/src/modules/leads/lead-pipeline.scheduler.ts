/**
 * Lead Pipeline Scheduler — runs every 15 minutes:
 *   1. Score all fan profiles → upsert leads
 *   2. Run trigger cycle (dispatch actions for upgraded leads)
 *
 * Strategy: setInterval fallback (no Redis dependency).
 * Duplicate-run protection: boolean lock.
 */

import { runLeadScoringPipeline } from "./leads.service";
import { runTriggerCycle } from "./lead-triggers.service";

const INTERVAL_MS = 15 * 60_000;  // 15 minutes

let running = false;
let timer: NodeJS.Timeout | null = null;

async function runLeadPipelineCycle(): Promise<void> {
  if (running) {
    console.log("[LeadScheduler] Previous cycle still running — skipping");
    return;
  }

  running = true;
  console.log("[LeadScheduler] Cycle starting...");

  // Step 1: Score all fan profiles → upsert leads
  try {
    const result = await runLeadScoringPipeline(500);
    console.log(
      `[LeadScheduler] Scoring done — ` +
      `scored=${result.scored} upserted=${result.upserted} errors=${result.errors}`,
    );
  } catch (err) {
    console.error("[LeadScheduler] Scoring error:", (err as Error).message);
  }

  // Step 2: Run action triggers
  try {
    const triggers = await runTriggerCycle();
    console.log(
      `[LeadScheduler] Triggers done — ` +
      `processed=${triggers.processed} triggered=${triggers.triggered} skipped=${triggers.skipped}`,
    );
  } catch (err) {
    console.error("[LeadScheduler] Trigger error:", (err as Error).message);
  }

  running = false;
  console.log("[LeadScheduler] Cycle complete.");
}

export function startLeadPipelineScheduler(): void {
  if (timer) return;

  // Fire immediately on boot
  runLeadPipelineCycle();

  timer = setInterval(() => {
    runLeadPipelineCycle();
  }, INTERVAL_MS);

  console.log(`[LeadScheduler] Started — every ${INTERVAL_MS / 60_000} min`);
}

export function stopLeadPipelineScheduler(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
