import { supabase } from "../../config/supabase";
import { env } from "../../config/env";
import { getIntelligenceInsights } from "../intelligence/intelligence.service";
import { generateTelegramLink } from "../fan-capture/telegram.service";
import { getVariantPerformance } from "./variant.service";
import { checkNewBestKeyword, checkHighIntentFans, HIGH_INTENT_THRESHOLD } from "./alert.service";
import {
  TrafficRecommendation,
  HighIntentResult,
  OptimizationResult,
} from "./optimization.types";
import { IntelligenceInsights } from "../intelligence/intelligence.types";

// ── Traffic routing recommendation ───────────────────────────────────────────

export async function getTrafficRecommendation(
  insights?: IntelligenceInsights,
): Promise<TrafficRecommendation> {
  const data = insights ?? await getIntelligenceInsights();
  const best = data.bestKeyword;

  if (!best) {
    return {
      recommendedKeyword: null,
      reason:             "No conversion data yet — all keywords have equal priority",
      conversionRate:     0,
      conversions:        0,
      fansCaptures:       0,
      deepLink:           null,
    };
  }

  const linkResult = generateTelegramLink(best.keyword);

  return {
    recommendedKeyword: best.keyword,
    reason:
      `${best.keyword} has the highest conversion rate at ${best.conversionRate}% ` +
      `(${best.conversions} tracked clicks from ${best.fansCaptures} captured fan${best.fansCaptures !== 1 ? "s" : ""})`,
    conversionRate: best.conversionRate,
    conversions:    best.conversions,
    fansCaptures:   best.fansCaptures,
    deepLink:       linkResult.link,
  };
}

// ── Fan telegram_user_id lookup ───────────────────────────────────────────────

async function getTelegramIdForFan(fanId: string): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from("fans")
    .select("telegram_user_id")
    .eq("id", fanId)
    .single();
  return (data as { telegram_user_id: string | null } | null)?.telegram_user_id ?? null;
}

// ── High-intent fan trigger ───────────────────────────────────────────────────

export async function triggerHighIntentFans(
  insights?: IntelligenceInsights,
): Promise<HighIntentResult> {
  const data     = insights ?? await getIntelligenceInsights();
  const eligible = data.fanScores.filter(f => f.score >= HIGH_INTENT_THRESHOLD);

  const triggered = await checkHighIntentFans(eligible, getTelegramIdForFan);

  return {
    threshold: HIGH_INTENT_THRESHOLD,
    checked:   data.fanScores.length,
    triggered,
  };
}

// ── Full optimization cycle ───────────────────────────────────────────────────

export async function runOptimizationCycle(): Promise<OptimizationResult> {
  console.log("[Optimization] Running full optimization cycle...");

  // Single insights fetch — shared across all checks
  const insights = await getIntelligenceInsights();

  const [trafficRecommendation, highIntentResult, variantPerformance, keywordAlert] =
    await Promise.all([
      getTrafficRecommendation(insights),
      triggerHighIntentFans(insights),
      getVariantPerformance(),
      checkNewBestKeyword(insights),
    ]);

  const alertsSent: string[] = [];
  if (keywordAlert) alertsSent.push(keywordAlert);
  for (const f of highIntentResult.triggered) {
    alertsSent.push(`High-intent: ${f.name} (${f.score}pts)`);
  }

  console.log(`[Optimization] Cycle complete — ${alertsSent.length} alert(s) sent`);

  return {
    trafficRecommendation,
    highIntentResult,
    alertsSent,
    variantPerformance,
    ranAt: new Date().toISOString(),
  };
}
