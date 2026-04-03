import { Router } from "express";
import { getInsightsHandler } from "./intelligence.controller";

const router = Router();
router.get("/intelligence/insights", getInsightsHandler);

export default router;
