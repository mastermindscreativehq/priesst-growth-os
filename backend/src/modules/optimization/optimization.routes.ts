import { Router } from "express";
import {
  getRecommendationHandler,
  runOptimizationHandler,
  getVariantsHandler,
} from "./optimization.controller";

const router = Router();

router.get("/optimization/recommend", getRecommendationHandler);
router.post("/optimization/run",      runOptimizationHandler);
router.get("/optimization/variants",  getVariantsHandler);

export default router;
