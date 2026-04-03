import { Request, Response } from "express";
import { getIntelligenceInsights } from "./intelligence.service";
import { checkNewBestKeyword, checkHighIntentFans } from "../optimization/alert.service";
import { supabase } from "../../config/supabase";

async function getTelegramIdForFan(fanId: string): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase
    .from("fans")
    .select("telegram_user_id")
    .eq("id", fanId)
    .single();
  return (data as { telegram_user_id: string | null } | null)?.telegram_user_id ?? null;
}

// ── GET /api/intelligence/insights ───────────────────────────────────────────
export async function getInsightsHandler(_req: Request, res: Response): Promise<void> {
  try {
    const insights = await getIntelligenceInsights();

    // Run optimization checks fire-and-forget — never blocks the response
    Promise.all([
      checkNewBestKeyword(insights),
      checkHighIntentFans(insights.fanScores, getTelegramIdForFan),
    ]).catch(err => {
      console.error("[Intelligence] Background optimization check error:", (err as Error).message);
    });

    res.json({ success: true, data: insights });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}
