import { Request, Response } from "express";
import {
  importComments,
  getRawComments,
  getCommentStats,
} from "./comments.service";
import { CommentImportInput, CommentRawFilters } from "./comments.types";

/** Safely coerce a query param to string | undefined */
function qs(v: unknown): string | undefined {
  if (typeof v === "string") return v || undefined;
  if (Array.isArray(v) && typeof v[0] === "string") return (v[0] as string) || undefined;
  return undefined;
}

// ── POST /api/comments/import ─────────────────────────────────────────────────

export async function importCommentsHandler(req: Request, res: Response): Promise<void> {
  const body = req.body;

  // Accept { comments: [...] } or a bare array
  const raw: unknown = Array.isArray(body) ? body : body?.comments;

  if (!Array.isArray(raw)) {
    res.status(400).json({
      success: false,
      error: "Body must be an array of comments or { comments: [...] }",
    });
    return;
  }

  if (raw.length === 0) {
    res.status(400).json({ success: false, error: "comments array is empty" });
    return;
  }

  if (raw.length > 1000) {
    res.status(400).json({ success: false, error: "Max 1000 comments per import request" });
    return;
  }

  const inputs = raw as CommentImportInput[];
  const batchId = qs(req.body?.batch_id) ?? undefined;

  try {
    const result = await importComments(inputs, batchId);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/comments/raw ─────────────────────────────────────────────────────

export async function getRawCommentsHandler(req: Request, res: Response): Promise<void> {
  const platform  = qs(req.query.platform);
  const song      = qs(req.query.song);
  const limitStr  = qs(req.query.limit);
  const procStr   = qs(req.query.processed);

  const filters: CommentRawFilters = {
    platform,
    song,
    limit: limitStr ? Number(limitStr) : 100,
    processed: procStr === "true" ? true : procStr === "false" ? false : undefined,
  };

  try {
    const comments = await getRawComments(filters);
    res.json({ success: true, count: comments.length, data: comments });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}

// ── GET /api/comments/stats ───────────────────────────────────────────────────

export async function getCommentStatsHandler(_req: Request, res: Response): Promise<void> {
  try {
    const stats = await getCommentStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, error: (err as Error).message });
  }
}
