/**
 * Outreach Service — send personalized messages to leads and track delivery.
 *
 * Sending strategy:
 *
 *   TIER A — lead has a matching Telegram fan (fans.telegram_user_id)
 *     → Send directly via Telegram Bot API (no polling required)
 *     → channel = 'telegram', status = 'sent' or 'failed'
 *
 *   TIER B — lead is YouTube-only (no Telegram chat ID)
 *     → Generate a capture link, log message as 'capture_link'
 *     → status = 'pending' (manual action or future automated reply)
 *
 * All sends are logged to outreach_messages for full delivery tracking.
 *
 * Reply tracking: the Telegram bot's message listener (telegram.service.ts)
 * calls recordReply() when an outreach recipient replies.
 */

import { supabase } from "../../config/supabase";
import { env } from "../../config/env";
import { buildTemplate, templateKeyForTier, type TemplateKey, type TemplateContext } from "./message-templates";
import { getOrCreateCaptureLink } from "./lead-capture-links.service";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface OutreachResult {
  leadId:      string;
  outreachId:  string;
  channel:     "telegram" | "capture_link" | "manual";
  status:      "sent" | "failed" | "pending";
  templateKey: TemplateKey;
  telegramSent: boolean;
  captureLink: string | null;
  message?:    string;
}

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

// ── Telegram HTTP send (no polling required) ──────────────────────────────────

async function sendViaTelegramApi(chatId: string, text: string): Promise<boolean> {
  const token = env.telegramBotToken;
  if (!token) {
    console.warn("[Outreach] TELEGRAM_BOT_TOKEN not set — cannot send");
    return false;
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ chat_id: chatId, text }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error(`[Outreach] Telegram API error (${res.status}): ${body.slice(0, 200)}`);
      return false;
    }

    return true;
  } catch (err) {
    console.error("[Outreach] Telegram send failed:", (err as Error).message);
    return false;
  }
}

// ── Lookup: find Telegram chat ID for a lead (via fans table) ─────────────────

async function findTelegramChatId(lead: {
  platform: string;
  username: string;
}): Promise<{ fanId: string; chatId: string } | null> {
  // Match by username in fans table (Telegram username must match YouTube username)
  // This is a best-effort match — not all fans will be found this way
  const { data } = await db()
    .from("fans")
    .select("id, telegram_user_id, username")
    .eq("username", lead.username)
    .not("telegram_user_id", "is", null)
    .maybeSingle();

  if (!data?.telegram_user_id) return null;
  return { fanId: data.id as string, chatId: data.telegram_user_id as string };
}

// ── Check if lead already has an outreach message ────────────────────────────

async function hasExistingOutreach(leadId: string, templateKey: TemplateKey): Promise<boolean> {
  const { count } = await db()
    .from("outreach_messages")
    .select("id", { count: "exact", head: true })
    .eq("lead_id", leadId)
    .eq("template_key", templateKey)
    .in("status", ["sent", "pending"]);

  return (count ?? 0) > 0;
}

// ── Core send ─────────────────────────────────────────────────────────────────

export async function sendLeadOutreach(lead: {
  id:           string;
  platform:     string;
  username:     string;
  display_name: string | null;
  score_tier:   string;
  lead_score:   number;
  source_song?:  string | null;
  signal_type?:  string | null;
}): Promise<OutreachResult> {
  const templateKey = templateKeyForTier(lead.score_tier);

  // Idempotency: skip if already sent at this template key
  if (await hasExistingOutreach(lead.id, templateKey)) {
    return {
      leadId:      lead.id,
      outreachId:  "",
      channel:     "telegram",
      status:      "sent",
      templateKey,
      telegramSent: false,
      captureLink: null,
      message:     "already_sent",
    };
  }

  // Get or create capture link for this lead
  const captureLink = await getOrCreateCaptureLink(lead.id);

  const ctx: TemplateContext = {
    displayName:   lead.display_name ?? lead.username,
    sourceSong:    lead.source_song  ?? null,
    signalType:    lead.signal_type  ?? null,
    platform:      lead.platform,
    captureLink:   captureLink?.telegramLink ?? null,
    superfanScore: lead.lead_score,
  };

  const messageBody = buildTemplate(templateKey, ctx);
  const now          = new Date().toISOString();

  // Try Telegram direct send if we can find a matching fan
  const telegramFan  = await findTelegramChatId({ platform: lead.platform, username: lead.username });
  let channel: OutreachResult["channel"] = "capture_link";
  let status:  OutreachResult["status"]  = "pending";
  let telegramSent = false;
  let fanId: string | null = telegramFan?.fanId ?? null;

  if (telegramFan) {
    const sent = await sendViaTelegramApi(telegramFan.chatId, messageBody);
    telegramSent = sent;
    channel = "telegram";
    status  = sent ? "sent" : "failed";
  }

  // Log the outreach message
  const { data: outreachRow, error } = await db()
    .from("outreach_messages")
    .insert({
      lead_id:          lead.id,
      fan_id:           fanId,
      template_key:     templateKey,
      channel,
      telegram_chat_id: telegramFan?.chatId ?? null,
      message_body:     messageBody,
      capture_link:     captureLink?.telegramLink ?? null,
      status,
      sent_at:          status === "sent" ? now : null,
      failed_reason:    status === "failed" ? "telegram_api_error" : null,
      created_at:       now,
      updated_at:       now,
    })
    .select("id")
    .single();

  if (error) {
    console.error("[Outreach] Log insert failed:", error.message);
  }

  const outreachId = outreachRow?.id ?? "";

  // Update lead: mark as contacted
  if (status === "sent" || channel === "capture_link") {
    await db()
      .from("leads")
      .update({
        status:          "contacted",
        action_taken:    templateKey,
        action_taken_at: now,
        updated_at:      now,
      })
      .eq("id", lead.id)
      .eq("status", "new");   // only advance from 'new'
  }

  console.log(
    `[Outreach] ${templateKey} → ${lead.platform}:${lead.username} ` +
    `channel=${channel} status=${status} score=${lead.lead_score}`,
  );

  return {
    leadId:      lead.id,
    outreachId,
    channel,
    status,
    templateKey,
    telegramSent,
    captureLink: captureLink?.telegramLink ?? null,
  };
}

// ── Batch outreach: process all leads that need outreach ──────────────────────

export async function runOutreachBatch(limit = 50): Promise<{
  processed: number;
  sent:      number;
  pending:   number;
  failed:    number;
}> {
  // Fetch non-cold leads that haven't been contacted yet
  const { data: leads, error } = await db()
    .from("leads")
    .select(`
      id, platform, username, display_name, score_tier, lead_score, status,
      fan_profiles (source_song, audience_segment)
    `)
    .neq("score_tier", "cold")
    .eq("status", "new")
    .order("lead_score", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[Outreach] Batch fetch failed:", error.message);
    return { processed: 0, sent: 0, pending: 0, failed: 0 };
  }

  let sent    = 0;
  let pending = 0;
  let failed  = 0;

  for (const lead of leads ?? []) {
    const profile = lead.fan_profiles as { source_song?: string | null } | null;
    const result = await sendLeadOutreach({
      id:           lead.id,
      platform:     lead.platform,
      username:     lead.username,
      display_name: lead.display_name,
      score_tier:   lead.score_tier,
      lead_score:   lead.lead_score,
      source_song:  profile?.source_song ?? null,
    });

    if (result.message === "already_sent") continue;
    if (result.status === "sent")    sent++;
    if (result.status === "pending") pending++;
    if (result.status === "failed")  failed++;
  }

  const total = sent + pending + failed;
  console.log(`[Outreach] Batch done — total=${total} sent=${sent} pending=${pending} failed=${failed}`);
  return { processed: total, sent, pending, failed };
}

// ── Reply tracking ────────────────────────────────────────────────────────────

export async function recordReply(telegramChatId: string, replyText: string): Promise<void> {
  const now = new Date().toISOString();

  // Find the most recent outreach message to this chat ID
  const { data } = await db()
    .from("outreach_messages")
    .select("id, lead_id")
    .eq("telegram_chat_id", telegramChatId)
    .eq("status", "sent")
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data) return;

  await db()
    .from("outreach_messages")
    .update({
      status:     "replied",
      replied_at: now,
      reply_text: replyText.slice(0, 1000),
      updated_at: now,
    })
    .eq("id", data.id);

  // Advance lead to "qualified"
  await db()
    .from("leads")
    .update({ status: "qualified", updated_at: now })
    .eq("id", data.lead_id)
    .eq("status", "contacted");
}

// ── Conversion tracking ───────────────────────────────────────────────────────

export async function recordOutreachConversion(
  leadId:          string,
  streamEventId:   string,
): Promise<void> {
  const now = new Date().toISOString();

  // Find the most recent outreach message for this lead
  const { data } = await db()
    .from("outreach_messages")
    .select("id")
    .eq("lead_id", leadId)
    .in("status", ["sent", "replied"])
    .order("sent_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (data) {
    await db()
      .from("outreach_messages")
      .update({
        status:              "converted",
        converted_at:        now,
        conversion_event_id: streamEventId,
        updated_at:          now,
      })
      .eq("id", data.id);
  }

  // Advance lead to "converted"
  await db()
    .from("leads")
    .update({ status: "converted", updated_at: now })
    .eq("id", leadId);
}

// ── Query: outreach messages ──────────────────────────────────────────────────

export async function getOutreachMessages(filters: {
  leadId?:  string;
  status?:  string;
  channel?: string;
  limit?:   number;
} = {}) {
  const limit = Math.min(filters.limit ?? 100, 500);

  let query = db()
    .from("outreach_messages")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (filters.leadId)  query = query.eq("lead_id", filters.leadId);
  if (filters.status)  query = query.eq("status",  filters.status);
  if (filters.channel) query = query.eq("channel", filters.channel);

  const { data, error } = await query;
  if (error) throw new Error(`getOutreachMessages failed: ${error.message}`);
  return data ?? [];
}

// ── Summary stats ─────────────────────────────────────────────────────────────

export async function getOutreachSummary() {
  const [totalRes, statusRes, convRes, replyRes] = await Promise.all([
    db().from("outreach_messages").select("id", { count: "exact", head: true }),
    db().from("outreach_messages").select("status"),
    db().from("outreach_messages").select("id", { count: "exact", head: true }).eq("status", "converted"),
    db().from("outreach_messages").select("id", { count: "exact", head: true }).eq("status", "replied"),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const r of (statusRes.data ?? [])) {
    const s = r.status as string;
    statusCounts[s] = (statusCounts[s] ?? 0) + 1;
  }

  return {
    totalSent:        totalRes.count    ?? 0,
    conversions:      convRes.count     ?? 0,
    replies:          replyRes.count    ?? 0,
    conversionRate:   totalRes.count
      ? Math.round(((convRes.count ?? 0) / totalRes.count) * 1000) / 10
      : 0,
    byStatus: statusCounts,
  };
}
