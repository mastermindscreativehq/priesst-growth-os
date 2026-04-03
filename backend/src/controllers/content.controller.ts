import { Request, Response } from "express";
import { getRealSignals } from "../modules/signal-intelligence/signal.service";
import { processSignals } from "../modules/signal-intelligence/signal.processor";
import { generateRecommendations } from "../modules/content-engine/content.generator";
import { autoScheduleHighScore } from "../modules/distribution-engine/distribution.service";

export async function getContentRecommendations(req: Request, res: Response): Promise<void> {
  const raw       = await getRealSignals();
  const processed = processSignals(raw);
  const highScore = processed.filter((s) => s.finalScore > 70);

  if (highScore.length === 0) {
    res.json({ success: true, count: 0, data: [] });
    return;
  }

  const recommendations = await generateRecommendations(highScore);

  // Auto-trigger: schedule any recommendation where signal finalScore > 80
  autoScheduleHighScore(recommendations, processed);

  // Enrich each recommendation with signal metadata for the frontend
  const signalMap = new Map(processed.map((s) => [s.id, s]));

  res.json({
    success: true,
    count:   recommendations.length,
    data:    recommendations.map((rec) => {
      const signal = signalMap.get(rec.signalId);
      return {
        ...rec,
        platform:    signal?.platform   ?? null,
        emotion:     signal?.emotion    ?? null,
        topic:       signal?.topic      ?? null,
        signalScore: signal?.finalScore ?? null,
      };
    }),
  });
}
