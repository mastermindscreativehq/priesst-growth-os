import { Router } from "express";
import {
  trackConversionHandler,
  getConversionSummaryHandler,
  redirectAndTrackHandler,
} from "./conversion.controller";

// Mounted at /api — standard JSON endpoints
export const conversionApiRouter = Router();
conversionApiRouter.post("/conversion/track",  trackConversionHandler);
conversionApiRouter.get("/conversion/summary", getConversionSummaryHandler);

// Mounted at /r — redirect + track, no /api prefix
export const redirectRouter = Router();
redirectRouter.get("/:destination/:fanId/:songKey", redirectAndTrackHandler);
