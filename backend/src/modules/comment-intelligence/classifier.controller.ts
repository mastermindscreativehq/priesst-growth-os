import { Request, Response } from "express";
import {
  classifyUnprocessed,
  getClassifiedComments,
  getCommentInsights,
} from "./classifier.service";
import { ClassifiedCommentFilters } from "./comments.types";

/** Safely coerce a query param to string | undefined */
function qs(v: unknown): string | undefined {
  if (typeof v === "string") return v || undefined;
  if (Array.isArray(v) && typeof v[0] === "string") return (v[0] as string) || undefined;
  return undefined;
}

// ── POST /api/comments/classify ───────────────────────────────────────────────

export async function classifyCommentsHandler(req: Request, res: Response): Promise<void> {
  const limitStr = qs(req.body?.limit) ?? qs(req.query.limit);
  const limit    = limitStr ? Math.min(Number(limitStr), 200) : 50;

  if (isNaN(limit) || limit < 1) {
    res.status(400).json({ success: false, error: "limit must be a positive integer (max 200)" });
    return;
  }

  try {
    const result = await classifyUnprocessed(limit);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/comments/classified ──────────────────────────────────────────────

export async function getClassifiedHandler(req: Request, res: Response): Promise<void> {
  const filters: ClassifiedCommentFilters = {
    category:  qs(req.query.category),
    sentiment: qs(req.query.sentiment),
    song:      qs(req.query.song),
    platform:  qs(req.query.platform),
    limit:     qs(req.query.limit) ? Number(qs(req.query.limit)) : 100,
  };

  try {
    const comments = await getClassifiedComments(filters);
    res.json({ success: true, count: comments.length, data: comments });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/comments/insights ────────────────────────────────────────────────

export async function getInsightsHandler(_req: Request, res: Response): Promise<void> {
  try {
    const insights = await getCommentInsights();
    res.json({ success: true, data: insights });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}
