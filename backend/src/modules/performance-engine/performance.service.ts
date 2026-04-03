import { ProcessedSignal } from "../signal-intelligence/signal.types";
import {
  PerformanceResult,
  PerformanceStatus,
  PerformanceMetrics,
  LearningWeight,
} from "./performance.types";

// ── In-memory stores ──────────────────────────────────────────────────────────
const resultStore  = new Map<string, PerformanceResult>();
const weightStore  = new Map<string, { multiplier: number; samples: number }>();

// ── Seeded PRNG ───────────────────────────────────────────────────────────────
// Same signalId always produces the same simulated metrics — consistent across requests.
function seededRng(seed: string): () => number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 2654435761);
  }
  h ^= h >>> 16;
  return function next() {
    h = Math.imul(h ^ (h >>> 16), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    h ^= h >>> 16;
    return (h >>> 0) / 0xffffffff;
  };
}

// ── Simulation ────────────────────────────────────────────────────────────────
function simulateMetrics(signal: ProcessedSignal): PerformanceMetrics {
  const rng = seededRng(signal.id);

  // Base audience size scales with finalScore
  const baseViews = 200 + signal.finalScore * 250;
  const views = Math.round(baseViews * (0.6 + rng() * 0.8));

  // Like rate: 2–10% based on engagementScore
  const likeRate = 0.02 + (signal.engagementScore / 100) * 0.08 * rng();
  const likes    = Math.round(views * likeRate);

  // Comment rate: 0.5–2% (lower than likes)
  const commentRate = 0.005 + 0.015 * rng();
  const comments    = Math.round(views * commentRate);

  // Share rate: driven by virality
  const shareRate = (signal.viralityScore / 100) * 0.04 * rng();
  const shares    = Math.round(views * shareRate);

  // Save rate: 1–3% — content people want to revisit
  const saveRate = 0.01 + 0.02 * rng();
  const saves    = Math.round(views * saveRate);

  return { views, likes, comments, shares, saves };
}

// ── Scoring ───────────────────────────────────────────────────────────────────
// Weighted ER: shares and saves count for more (signal reach intent)
function calcEngagementRate(m: PerformanceMetrics): number {
  if (!m.views) return 0;
  const weighted = m.likes + m.comments + m.shares * 2 + m.saves * 1.5;
  return weighted / m.views;
}

// ER of ~8% → score 100; normalized 0–100
function calcPerformanceScore(er: number): number {
  return Math.min(100, Math.round((er / 0.08) * 100 * 10) / 10);
}

function classify(score: number): PerformanceStatus {
  if (score >= 70) return "win";
  if (score >= 40) return "average";
  return "flop";
}

// ── Learning weights ──────────────────────────────────────────────────────────
function weightKey(emotion: string, topic: string): string {
  return `${emotion}_${topic}`;
}

function updateWeights(result: PerformanceResult, emotion: string, topic: string): void {
  const key = weightKey(emotion, topic);
  const current = weightStore.get(key) ?? { multiplier: 1.0, samples: 0 };

  let delta = 0;
  if (result.status === "win")  delta = +0.10;
  if (result.status === "flop") delta = -0.15;
  // "average" → no change

  const multiplier = Math.min(1.5, Math.max(0.5, current.multiplier + delta));
  weightStore.set(key, { multiplier, samples: current.samples + 1 });
}

// ── Public: learning multiplier (used by signal processor) ───────────────────
export function getLearningMultiplier(emotion: string, topic: string): number {
  return weightStore.get(weightKey(emotion, topic))?.multiplier ?? 1.0;
}

export function getLearningWeights(): LearningWeight[] {
  return [...weightStore.entries()].map(([key, v]) => ({
    key,
    multiplier: Math.round(v.multiplier * 1000) / 1000,
    sampleSize: v.samples,
  }));
}

// ── Public: generate / retrieve results ──────────────────────────────────────
export function getPerformanceResults(signals: ProcessedSignal[]): PerformanceResult[] {
  for (const signal of signals) {
    if (resultStore.has(signal.id)) continue; // already simulated

    const metrics          = simulateMetrics(signal);
    const engagementRate   = calcEngagementRate(metrics);
    const performanceScore = calcPerformanceScore(engagementRate);
    const status           = classify(performanceScore);
    const delta            = Math.round((performanceScore - signal.viralityScore) * 10) / 10;

    const result: PerformanceResult = {
      signalId:         signal.id,
      platform:         signal.platform,
      metrics,
      engagementRate:   Math.round(engagementRate * 10000) / 10000,
      performanceScore,
      predictedVirality: signal.viralityScore,
      delta,
      status,
    };

    resultStore.set(signal.id, result);
    updateWeights(result, signal.emotion, signal.topic);

    console.log(
      `[Performance] ${signal.id.slice(-8)} → score ${performanceScore} (${status}) | delta ${delta > 0 ? "+" : ""}${delta}`
    );
  }

  return signals.map((s) => resultStore.get(s.id)!);
}
