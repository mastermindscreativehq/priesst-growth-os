import { Request, Response } from "express";
import {
  getLeadQueue,
  getLeadQueueSummary,
  markLeadStatus,
} from "./lead-capture.service";

export async function getLeadQueueHandler(req: Request, res: Response) {
  try {
    const { status } = req.query as Record<string, string | undefined>;
    const items = await getLeadQueue(status || undefined);
    res.json({ data: items, count: items.length });
  } catch (err) {
    console.error("[LeadCapture] getLeadQueue error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function getLeadQueueSummaryHandler(_req: Request, res: Response) {
  try {
    const summary = await getLeadQueueSummary();
    res.json({ data: summary });
  } catch (err) {
    console.error("[LeadCapture] getLeadQueueSummary error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function markLeadCompleteHandler(req: Request, res: Response) {
  try {
    const id = req.params.id as string;
    await markLeadStatus(id, "completed");
    res.json({ ok: true });
  } catch (err) {
    console.error("[LeadCapture] markComplete error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function markLeadFailedHandler(req: Request, res: Response) {
  try {
    const id = req.params.id as string;
    await markLeadStatus(id, "failed");
    res.json({ ok: true });
  } catch (err) {
    console.error("[LeadCapture] markFailed error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}
