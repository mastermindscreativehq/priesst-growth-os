/**
 * Channel Ingestion Scheduler — checks for due channel jobs every 30 minutes.
 *
 * Each channel_ingestion_job has its own next_run_at timestamp.
 * This scheduler simply wakes up, checks which jobs are due, and runs them.
 *
 * Duplicate-run protection: boolean lock.
 */

import { runActiveChannelJobs } from "./channel-ingestion.service";

const INTERVAL_MS = 30 * 60_000;  // check every 30 minutes

let running = false;
let timer: NodeJS.Timeout | null = null;

async function runChannelSchedulerCycle(): Promise<void> {
  if (running) {
    console.log("[ChannelScheduler] Previous cycle still running — skipping");
    return;
  }

  running = true;
  console.log("[ChannelScheduler] Checking for due channel jobs...");

  try {
    const result = await runActiveChannelJobs();
    console.log(`[ChannelScheduler] Done — ran=${result.ran} errors=${result.errors}`);
  } catch (err) {
    console.error("[ChannelScheduler] Cycle error:", (err as Error).message);
  }

  running = false;
}

export function startChannelScheduler(): void {
  if (timer) return;

  // Fire immediately on boot — pick up any overdue jobs
  runChannelSchedulerCycle();

  timer = setInterval(() => {
    runChannelSchedulerCycle();
  }, INTERVAL_MS);

  console.log(`[ChannelScheduler] Started — polling every ${INTERVAL_MS / 60_000} min`);
}

export function stopChannelScheduler(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
