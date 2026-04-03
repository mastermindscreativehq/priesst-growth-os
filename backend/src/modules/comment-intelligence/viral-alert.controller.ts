import { Request, Response } from "express";
import { scanForAlerts, getAlerts } from "./viral-alert.service";

// ── POST /api/comments/alerts/scan ────────────────────────────────────────────

export async function scanAlertsHandler(req: Request, res: Response): Promise<void> {
  const windowHours = req.body?.windowHours ? Number(req.body.windowHours) : 24;

  if (isNaN(windowHours) || windowHours < 1 || windowHours > 168) {
    res.status(400).json({ success: false, error: "windowHours must be between 1 and 168" });
    return;
  }

  try {
    const result = await scanForAlerts(windowHours);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/comments/alerts ──────────────────────────────────────────────────

export async function getAlertsHandler(req: Request, res: Response): Promise<void> {
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  try {
    const alerts = await getAlerts(limit);
    res.json({ success: true, count: alerts.length, data: alerts });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}
