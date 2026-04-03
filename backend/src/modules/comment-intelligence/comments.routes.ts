import { Router } from "express";
import {
  importCommentsHandler,
  getRawCommentsHandler,
  getCommentStatsHandler,
} from "./comments.controller";
import {
  classifyCommentsHandler,
  getClassifiedHandler,
  getInsightsHandler,
} from "./classifier.controller";
import {
  generateWeeklyReportHandler,
  getReportsHandler,
} from "./report.controller";
import {
  scanAlertsHandler,
  getAlertsHandler,
} from "./viral-alert.controller";
import {
  ingestTikTokHandler,
  discoverYouTubeHandler,
  ingestYouTubeCommentsHandler,
  ingestYouTubeFullRunHandler,
  ingestApifyYouTubeHandler,
  ingestApifyVideoHandler,
  ingestApifyVideosHandler,
} from "./comments-ingest.controller";

const router = Router();

// Phase 0.5 — provider-based ingestion: TikTok
router.post("/comments/ingest/tiktok",                    ingestTikTokHandler);

// Apify-based YouTube ingestion (manual trigger / test)
router.post("/comments/ingest/apify/youtube",             ingestApifyYouTubeHandler);
// Apify direct-video mode — single URL, startUrls only, no searchQueries
router.post("/comments/ingest/apify/video",               ingestApifyVideoHandler);
// Apify multi-video mode — array of URLs, aggregated results
router.post("/comments/ingest/apify/videos",              ingestApifyVideosHandler);

// YouTube ingestion
router.post("/comments/ingest/youtube/discover",          discoverYouTubeHandler);
router.post("/comments/ingest/youtube/comments",          ingestYouTubeCommentsHandler);
router.post("/comments/ingest/youtube/full-run",          ingestYouTubeFullRunHandler);

// Phase 1 — ingestion
router.post("/comments/import",                   importCommentsHandler);
router.get("/comments/raw",                       getRawCommentsHandler);
router.get("/comments/stats",                     getCommentStatsHandler);

// Phase 2 — classification
router.post("/comments/classify",                 classifyCommentsHandler);
router.get("/comments/classified",                getClassifiedHandler);
router.get("/comments/insights",                  getInsightsHandler);

// Phase 3 — reports + alerts
router.post("/comments/reports/generate-weekly",  generateWeeklyReportHandler);
router.get("/comments/reports",                   getReportsHandler);
router.post("/comments/alerts/scan",              scanAlertsHandler);
router.get("/comments/alerts",                    getAlertsHandler);

export default router;
