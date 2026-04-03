import { Router } from "express";
import {
  getLeadQueueHandler,
  getLeadQueueSummaryHandler,
  markLeadCompleteHandler,
  markLeadFailedHandler,
} from "./lead-capture.controller";

const router = Router();

// Static routes must precede the /:id param routes
router.get("/lead-capture-queue/summary",          getLeadQueueSummaryHandler);
router.get("/lead-capture-queue",                  getLeadQueueHandler);
router.post("/lead-capture-queue/:id/mark-complete", markLeadCompleteHandler);
router.post("/lead-capture-queue/:id/mark-failed",   markLeadFailedHandler);

export default router;
