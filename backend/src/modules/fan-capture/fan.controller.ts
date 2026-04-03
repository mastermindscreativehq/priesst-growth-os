import { Request, Response } from "express";
import { supabase } from "../../config/supabase";
import { captureFan, listFans, getFanSummary } from "./fan.service";
import { generateTelegramLink } from "./telegram.service";

// ── POST /api/fans/capture ────────────────────────────────────────────────────
export async function captureFanHandler(req: Request, res: Response): Promise<void> {
  if (!supabase) {
    res.status(503).json({
      success: false,
      error:   "Fan capture not available — SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set",
    });
    return;
  }

  const {
    username,
    telegramUserId,
    firstName,
    lastName,
    sourcePlatform,
    sourceSignalId,
    sourceContentId,
    entryKeyword,
    emotionalAngle,
    notes,
  } = req.body as Record<string, string | undefined>;

  try {
    const fan = await captureFan({
      username,
      telegramUserId,
      firstName,
      lastName,
      sourcePlatform,
      sourceSignalId,
      sourceContentId,
      entryKeyword,
      emotionalAngle,
      notes,
    });

    console.log(`[FanCapture] Captured: ${fan.id} via ${sourcePlatform ?? "api"} keyword=${entryKeyword ?? "—"}`);
    res.json({ success: true, data: fan });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/fans ─────────────────────────────────────────────────────────────
export async function listFansHandler(req: Request, res: Response): Promise<void> {
  const { sourcePlatform, entryKeyword, status } = req.query as Record<string, string | undefined>;

  try {
    const fans = await listFans({ sourcePlatform, entryKeyword, status });
    res.json({ success: true, count: fans.length, data: fans });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/fans/summary ─────────────────────────────────────────────────────
export async function getFanSummaryHandler(_req: Request, res: Response): Promise<void> {
  try {
    const summary = await getFanSummary();
    res.json({ success: true, data: summary });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/fans/telegram-link ───────────────────────────────────────────────
export function getTelegramLinkHandler(req: Request, res: Response): void {
  const { signalId, contentId, keyword } = req.query as Record<string, string | undefined>;

  // Determine payload: keyword wins, then signalId, then contentId, then fallback
  const rawPayload =
    keyword                        ??
    (signalId  ? `signal_${signalId}`  : null) ??
    (contentId ? `content_${contentId}` : null) ??
    "priesst";

  const result = generateTelegramLink(rawPayload);

  res.json({
    success:      true,
    telegramLink: result.link,
    payload:      result.payload,
    ...(result.warning ? { warning: result.warning } : {}),
  });
}
