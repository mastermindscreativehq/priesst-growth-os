import { Router } from "express";
import {
  getLeadsFeed,
  listOutreachMessages,
  getOutreachStats,
  runBatch,
  sendToLead,
  getCaptureLink,
  markConversion,
} from "./outreach.controller";

const router = Router();

// ── High-score leads feed ─────────────────────────────────────────────────────
// GET /api/leads/feed?minScore=30&tier=hot&limit=25
router.get("/leads/feed", getLeadsFeed);

// ── Outreach messages ─────────────────────────────────────────────────────────
router.get("/outreach",                    listOutreachMessages);
router.get("/outreach/summary",            getOutreachStats);

// ── Batch & single send ───────────────────────────────────────────────────────
router.post("/outreach/run-batch",         runBatch);
router.post("/outreach/send/:leadId",      sendToLead);

// ── Lead capture links ────────────────────────────────────────────────────────
router.get("/outreach/capture-link/:leadId", getCaptureLink);

// ── Conversion ────────────────────────────────────────────────────────────────
router.post("/outreach/conversion",        markConversion);

export default router;
