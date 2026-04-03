import { Request, Response } from "express";
import {
  getLeads,
  updateLeadStatus,
  recordLeadAction,
  getLeadSummary,
  runLeadScoringPipeline,
  type LeadStatus,
  type LeadFilters,
} from "./leads.service";
import { runTriggerCycle, getLeadsWithUpgradedTier } from "./lead-triggers.service";
import { scoreFanProfile } from "./lead-scoring.service";

export async function listLeads(req: Request, res: Response): Promise<void> {
  try {
    const filters: LeadFilters = {
      status:    req.query.status   as LeadStatus | undefined,
      tier:      req.query.tier     as string | undefined,
      platform:  req.query.platform as string | undefined,
      minScore:  req.query.minScore ? Number(req.query.minScore) : undefined,
      limit:     req.query.limit    ? Number(req.query.limit)    : undefined,
    };
    const leads = await getLeads(filters);
    res.json({ leads, count: leads.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function getLeadStats(req: Request, res: Response): Promise<void> {
  try {
    const summary = await getLeadSummary();
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function patchLeadStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id as string;
    const { status, notes } = req.body as { status: LeadStatus; notes?: string };
    if (!status) { res.status(400).json({ error: "status required" }); return; }
    await updateLeadStatus(id, status, notes);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function patchLeadAction(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id as string;
    const { action } = req.body as { action: string };
    if (!action) { res.status(400).json({ error: "action required" }); return; }
    await recordLeadAction(id, action);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function triggerScoringPipeline(req: Request, res: Response): Promise<void> {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 500;
    const result = await runLeadScoringPipeline(limit);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function triggerActionCycle(req: Request, res: Response): Promise<void> {
  try {
    const result = await runTriggerCycle();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function getUpgradedLeads(req: Request, res: Response): Promise<void> {
  try {
    const leads = await getLeadsWithUpgradedTier();
    res.json({ leads, count: leads.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function scoreProfile(req: Request, res: Response): Promise<void> {
  try {
    const fanProfileId = req.params.fanProfileId as string;
    const result = await scoreFanProfile(fanProfileId);
    if (!result) { res.status(404).json({ error: "Fan profile not found" }); return; }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}
