import { Request, Response } from "express";
import { getTrafficRecommendation, runOptimizationCycle } from "./optimization.service";
import { getVariantPerformance } from "./variant.service";

// ── GET /api/optimization/recommend ──────────────────────────────────────────
export async function getRecommendationHandler(_req: Request, res: Response): Promise<void> {
  try {
    const recommendation = await getTrafficRecommendation();
    res.json({ success: true, data: recommendation });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── POST /api/optimization/run ────────────────────────────────────────────────
// Triggers full cycle: high-intent checks, keyword alerts, variant rotation
export async function runOptimizationHandler(_req: Request, res: Response): Promise<void> {
  try {
    const result = await runOptimizationCycle();
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/optimization/variants ───────────────────────────────────────────
export async function getVariantsHandler(_req: Request, res: Response): Promise<void> {
  try {
    const performance = await getVariantPerformance();
    res.json({ success: true, count: performance.length, data: performance });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}
