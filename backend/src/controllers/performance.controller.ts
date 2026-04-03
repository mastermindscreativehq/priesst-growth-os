import { Request, Response } from "express";
import { getRealSignals } from "../modules/signal-intelligence/signal.service";
import { processSignals } from "../modules/signal-intelligence/signal.processor";
import { getPerformanceResults, getLearningWeights } from "../modules/performance-engine/performance.service";

export async function getPerformance(req: Request, res: Response): Promise<void> {
  const raw       = await getRealSignals();
  const processed = processSignals(raw);
  const results   = getPerformanceResults(processed);

  const wins    = results.filter((r) => r.status === "win").length;
  const average = results.filter((r) => r.status === "average").length;
  const flops   = results.filter((r) => r.status === "flop").length;
  const total   = results.length;
  const avgPerformanceScore = total
    ? Math.round((results.reduce((s, r) => s + r.performanceScore, 0) / total) * 10) / 10
    : 0;

  const weights = getLearningWeights();

  // Build signal map so we can attach emotion/topic/signalScore to each result
  const signalMap = new Map(processed.map((s) => [s.id, s]));

  res.json({
    success: true,
    count:   total,
    summary: {
      totalSimulated:     total,
      wins,
      average,
      flops,
      avgPerformanceScore,
      activeWeights:      weights.length,
    },
    learningWeights: weights,
    data: results.map((r) => {
      const signal = signalMap.get(r.signalId);
      return {
        signalId:          r.signalId,
        platform:          r.platform,
        emotion:           signal?.emotion    ?? null,
        topic:             signal?.topic      ?? null,
        signalScore:       signal?.finalScore ?? null,
        performanceScore:  r.performanceScore,
        engagementRate:    r.engagementRate,
        predictedVirality: r.predictedVirality,
        delta:             r.delta,
        status:            r.status,
        metrics:           r.metrics,
      };
    }),
  });
}
