import { Request, Response } from "express";
import {
  getOutreachMessages,
  getOutreachSummary,
  runOutreachBatch,
  sendLeadOutreach,
  recordOutreachConversion,
} from "./outreach.service";
import { getOrCreateCaptureLink } from "./lead-capture-links.service";
import { supabase } from "../../config/supabase";
import { getLeads } from "../leads/leads.service";

// ── High-score leads feed ─────────────────────────────────────────────────────
// Returns top leads by score with outreach status joined

export async function getLeadsFeed(req: Request, res: Response): Promise<void> {
  try {
    const limit     = Math.min(Number(req.query.limit ?? 25), 100);
    const minScore  = Number(req.query.minScore ?? 30);
    const tier      = req.query.tier as string | undefined;

    if (!supabase) { res.status(503).json({ error: "Database not configured" }); return; }

    // Fetch leads with latest outreach message joined
    let query = supabase
      .from("leads")
      .select(`
        id, platform, username, display_name, lead_score, score_tier,
        status, recommended_action, action_taken, action_taken_at,
        last_scored_at, created_at,
        outreach_messages (
          id, template_key, channel, status, sent_at, replied_at, converted_at, capture_link
        ),
        lead_capture_links (
          link_code, telegram_link, clicked_count, converted_at
        )
      `)
      .gte("lead_score", minScore)
      .order("lead_score", { ascending: false })
      .limit(limit);

    if (tier) query = query.eq("score_tier", tier);

    const { data, error } = await query;
    if (error) { res.status(500).json({ error: error.message }); return; }

    // Shape the response — pick the most recent outreach message per lead
    const leads = (data ?? []).map((lead: Record<string, unknown>) => {
      const messages = (lead.outreach_messages as Record<string, unknown>[]) ?? [];
      const latestOutreach = messages.sort(
        (a, b) => new Date(b.created_at as string || 0).getTime() - new Date(a.created_at as string || 0).getTime()
      )[0] ?? null;

      const links = (lead.lead_capture_links as Record<string, unknown>[]) ?? [];
      const captureLink = links[0] ?? null;

      return {
        id:               lead.id,
        platform:         lead.platform,
        username:         lead.username,
        displayName:      lead.display_name,
        leadScore:        lead.lead_score,
        scoreTier:        lead.score_tier,
        status:           lead.status,
        recommendedAction: lead.recommended_action,
        actionTaken:      lead.action_taken,
        lastScoredAt:     lead.last_scored_at,
        outreach: latestOutreach ? {
          templateKey:  latestOutreach.template_key,
          channel:      latestOutreach.channel,
          status:       latestOutreach.status,
          sentAt:       latestOutreach.sent_at,
          repliedAt:    latestOutreach.replied_at,
          convertedAt:  latestOutreach.converted_at,
          captureLink:  latestOutreach.capture_link,
        } : null,
        captureLink: captureLink ? {
          link:         captureLink.telegram_link,
          clickedCount: captureLink.clicked_count,
          convertedAt:  captureLink.converted_at,
        } : null,
      };
    });

    res.json({ leads, count: leads.length, minScore });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

// ── Outreach messages ─────────────────────────────────────────────────────────

export async function listOutreachMessages(req: Request, res: Response): Promise<void> {
  try {
    const messages = await getOutreachMessages({
      leadId:  req.query.leadId  as string | undefined,
      status:  req.query.status  as string | undefined,
      channel: req.query.channel as string | undefined,
      limit:   req.query.limit   ? Number(req.query.limit) : undefined,
    });
    res.json({ messages, count: messages.length });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

export async function getOutreachStats(req: Request, res: Response): Promise<void> {
  try {
    res.json(await getOutreachSummary());
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

// ── Manual batch outreach ─────────────────────────────────────────────────────

export async function runBatch(req: Request, res: Response): Promise<void> {
  try {
    const limit = req.query.limit ? Number(req.query.limit) : 50;
    res.json(await runOutreachBatch(limit));
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

// ── Send outreach to a single lead ────────────────────────────────────────────

export async function sendToLead(req: Request, res: Response): Promise<void> {
  try {
    const leadId = req.params.leadId as string;

    if (!supabase) { res.status(503).json({ error: "DB not configured" }); return; }

    const { data: lead, error } = await supabase
      .from("leads")
      .select("id, platform, username, display_name, score_tier, lead_score, fan_profiles(source_song)")
      .eq("id", leadId)
      .single();

    if (error || !lead) { res.status(404).json({ error: "Lead not found" }); return; }

    const profile = lead.fan_profiles as { source_song?: string | null } | null;
    const result  = await sendLeadOutreach({
      id:           lead.id,
      platform:     lead.platform,
      username:     lead.username,
      display_name: lead.display_name,
      score_tier:   lead.score_tier,
      lead_score:   lead.lead_score,
      source_song:  profile?.source_song ?? null,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

// ── Capture link ──────────────────────────────────────────────────────────────

export async function getCaptureLink(req: Request, res: Response): Promise<void> {
  try {
    const link = await getOrCreateCaptureLink(req.params.leadId as string);
    if (!link) { res.status(404).json({ error: "Could not generate capture link" }); return; }
    res.json(link);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}

// ── Record conversion manually ────────────────────────────────────────────────

export async function markConversion(req: Request, res: Response): Promise<void> {
  try {
    const { leadId, streamEventId } = req.body as { leadId: string; streamEventId: string };
    if (!leadId || !streamEventId) {
      res.status(400).json({ error: "leadId and streamEventId required" }); return;
    }
    await recordOutreachConversion(leadId, streamEventId);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
}
