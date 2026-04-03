import { Request, Response } from "express";
import { getHotLeads } from "./hot-leads.service";

export async function getHotLeadsHandler(req: Request, res: Response) {
  try {
    const { limit } = req.query as Record<string, string | undefined>;
    const leads = await getHotLeads(limit ? Number(limit) : 50);
    res.json({ data: leads, count: leads.length });
  } catch (err) {
    console.error("[HotLeads] getHotLeads error:", (err as Error).message);
    res.status(500).json({ error: (err as Error).message });
  }
}
