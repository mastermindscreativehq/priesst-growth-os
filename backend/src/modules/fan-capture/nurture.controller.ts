import { Request, Response } from "express";
import { supabase } from "../../config/supabase";
import { Fan } from "./fan.types";
import { triggerNurtureStep } from "./nurture-executor.service";
import { getNurtureLogs, getNurtureStats } from "./nurture-log.service";
import { getAllSequences } from "./nurture.service";
import { sendBotMessage } from "./telegram.service";

// ── POST /api/nurture/trigger ─────────────────────────────────────────────────
// Body: { fanId: string, stepNumber?: number }
export async function triggerNurtureHandler(req: Request, res: Response): Promise<void> {
  const { fanId, stepNumber = 1 } = req.body as { fanId?: string; stepNumber?: number };

  if (!fanId) {
    res.status(400).json({ success: false, error: "fanId is required" });
    return;
  }

  if (!supabase) {
    res.status(503).json({ success: false, error: "Supabase not configured" });
    return;
  }

  const { data, error } = await supabase
    .from("fans")
    .select("*")
    .eq("id", fanId)
    .single();

  if (error || !data) {
    res.status(404).json({ success: false, error: `Fan not found: ${fanId}` });
    return;
  }

  const fan = data as Fan;

  try {
    await triggerNurtureStep(fan, stepNumber, sendBotMessage);
    res.json({
      success:    true,
      message:    `Nurture step ${stepNumber} triggered for fan ${fanId}`,
      sequenceKey: fan.entry_keyword ?? null,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/nurture/sequences ────────────────────────────────────────────────
export function getNurtureSequencesHandler(_req: Request, res: Response): void {
  const sequences = getAllSequences();
  res.json({ success: true, count: sequences.length, data: sequences });
}

// ── GET /api/nurture/logs ─────────────────────────────────────────────────────
export async function getNurtureLogsHandler(req: Request, res: Response): Promise<void> {
  const limit = Math.min(parseInt((req.query.limit as string) ?? "50", 10), 200);

  try {
    const [logs, stats] = await Promise.all([
      getNurtureLogs(limit),
      getNurtureStats(),
    ]);
    res.json({ success: true, data: logs, stats });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}
