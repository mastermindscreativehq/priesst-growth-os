import app from "./app";
import { env } from "./config/env";
import { startIngestionScheduler }    from "./modules/comment-intelligence/ingestion-scheduler.service";
import { startApifyIngestScheduler }  from "./modules/comment-intelligence/apify-ingest.scheduler";
import { startLeadPipelineScheduler } from "./modules/leads/lead-pipeline.scheduler";
import { startChannelScheduler }      from "./modules/channel-ingestion/channel-scheduler.service";

// Optional: warm variant cache + Telegram if Redis / polling are available
// import { connectRedis }   from "./config/redis";
// import { warmCacheFromDB } from "./modules/optimization/variant-cache.service";
// import { initTelegramBot } from "./modules/fan-capture/telegram.service";
// import { startScheduler }  from "./modules/optimization/scheduler.service";

async function start() {
  console.log("[Boot] env loaded");
  console.log("[Boot] app created");

  app.listen(env.port, () => {
    console.log("[Boot] server listening on http://localhost:" + env.port);
    console.log("[Boot] environment: " + env.nodeEnv);

    // ── Schedulers ──────────────────────────────────────────────────────────
    // Each scheduler fires one immediate cycle then repeats on its interval.
    // Failures are isolated — one scheduler crash does not stop the others.

    try {
      startIngestionScheduler();
      console.log("[Boot] scheduler started: ingestion (20 min)");
    } catch (err) {
      console.error("[Boot] ingestion scheduler failed to start:", (err as Error).message);
    }

    try {
      startApifyIngestScheduler();
      console.log("[Boot] scheduler started: apify-ingest (30 min)");
    } catch (err) {
      console.error("[Boot] apify scheduler failed to start:", (err as Error).message);
    }

    try {
      startLeadPipelineScheduler();
      console.log("[Boot] scheduler started: lead-pipeline (15 min)");
    } catch (err) {
      console.error("[Boot] lead scheduler failed to start:", (err as Error).message);
    }

    try {
      startChannelScheduler();
      console.log("[Boot] scheduler started: channel-ingestion (30 min)");
    } catch (err) {
      console.error("[Boot] channel scheduler failed to start:", (err as Error).message);
    }

    console.log("[Boot] startup complete — all schedulers active");
  });
}

start().catch((err) => {
  console.error("[Boot] FATAL — startup crashed:", err);
  process.exit(1);
});
