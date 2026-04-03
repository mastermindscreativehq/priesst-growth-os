import { Request, Response } from "express";
import { generateWeeklyReport, getReports } from "./report.service";

// ── POST /api/comments/reports/generate-weekly ────────────────────────────────

export async function generateWeeklyReportHandler(_req: Request, res: Response): Promise<void> {
  try {
    const report = await generateWeeklyReport();
    res.json({ success: true, data: report });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/comments/reports ─────────────────────────────────────────────────

export async function getReportsHandler(req: Request, res: Response): Promise<void> {
  const limit = req.query.limit ? Number(req.query.limit) : 10;
  try {
    const reports = await getReports(limit);
    res.json({ success: true, count: reports.length, data: reports });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}
