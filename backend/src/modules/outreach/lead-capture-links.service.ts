/**
 * Lead Capture Links Service
 *
 * Each lead gets one unique Telegram deep link:
 *   https://t.me/{BOT_USERNAME}?start=lead_{linkCode}
 *
 * When a lead clicks this link and starts the bot:
 *   1. The fan is captured in the `fans` table (via telegram.service.ts)
 *   2. The linkCode is matched → the lead record is updated with the
 *      new fan_id → lead status advances to "contacted"
 *
 * The link_code format: "ld_" + 8 random alphanumeric chars (case-insensitive)
 */

import { supabase } from "../../config/supabase";
import { env } from "../../config/env";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface LeadCaptureLink {
  id:              string;
  leadId:          string;
  linkCode:        string;
  telegramLink:    string | null;
  clickedCount:    number;
  convertedFanId:  string | null;
  convertedAt:     string | null;
  createdAt:       string;
}

function db() {
  if (!supabase) throw new Error("Supabase not configured");
  return supabase;
}

// ── Code generation ───────────────────────────────────────────────────────────

function generateLinkCode(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let code = "ld_";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function buildTelegramLink(linkCode: string): string | null {
  if (!env.telegramBotUsername) return null;
  return `https://t.me/${env.telegramBotUsername}?start=lead_${linkCode}`;
}

// ── Get or create a capture link for a lead ───────────────────────────────────

export async function getOrCreateCaptureLink(leadId: string): Promise<LeadCaptureLink | null> {
  // Return existing link if present
  const { data: existing } = await db()
    .from("lead_capture_links")
    .select("*")
    .eq("lead_id", leadId)
    .maybeSingle();

  if (existing) {
    return rowToLink(existing);
  }

  // Create new link
  const linkCode     = generateLinkCode();
  const telegramLink = buildTelegramLink(linkCode);

  const { data, error } = await db()
    .from("lead_capture_links")
    .insert({
      lead_id:       leadId,
      link_code:     linkCode,
      telegram_link: telegramLink,
      clicked_count: 0,
    })
    .select("*")
    .single();

  if (error) {
    console.error("[CaptureLinks] Insert failed:", error.message);
    return null;
  }

  return rowToLink(data);
}

// ── Record a click ────────────────────────────────────────────────────────────

export async function recordLinkClick(linkCode: string): Promise<string | null> {
  const code = linkCode.toLowerCase().trim();

  const { data, error } = await db()
    .from("lead_capture_links")
    .select("id, lead_id, clicked_count")
    .eq("link_code", code)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as { id: string; lead_id: string; clicked_count: number };

  await db()
    .from("lead_capture_links")
    .update({
      clicked_count: (row.clicked_count ?? 0) + 1,
      updated_at:    new Date().toISOString(),
    })
    .eq("id", data.id);

  return data.lead_id as string;
}

// ── Resolve a lead capture payload from a Telegram /start message ──────────────
// Called from telegram.service.ts when payload starts with "lead_"

export async function resolveCapturePayload(payload: string): Promise<{
  leadId:   string;
  linkCode: string;
} | null> {
  // Payload format: "lead_{linkCode}"
  if (!payload.startsWith("lead_")) return null;
  const linkCode = payload.slice(5);  // strip "lead_" prefix

  const { data } = await db()
    .from("lead_capture_links")
    .select("id, lead_id, link_code")
    .eq("link_code", linkCode)
    .maybeSingle();

  if (!data) return null;
  const resolved = data as { id: string; lead_id: string; link_code: string; clicked_count: number };

  // Increment click count
  await db()
    .from("lead_capture_links")
    .update({
      clicked_count: (resolved.clicked_count ?? 0) + 1,
      updated_at:    new Date().toISOString(),
    })
    .eq("id", resolved.id);

  return { leadId: resolved.lead_id, linkCode: resolved.link_code };
}

// ── Mark a lead capture link as converted ─────────────────────────────────────
// Called after a fan is captured via the link

export async function markLinkConverted(linkCode: string, fanId: string): Promise<void> {
  const now = new Date().toISOString();

  await db()
    .from("lead_capture_links")
    .update({
      converted_fan_id: fanId,
      converted_at:     now,
      updated_at:       now,
    })
    .eq("link_code", linkCode);
}

// ── Row → type ────────────────────────────────────────────────────────────────

function rowToLink(row: Record<string, unknown>): LeadCaptureLink {
  return {
    id:             row.id           as string,
    leadId:         row.lead_id      as string,
    linkCode:       row.link_code    as string,
    telegramLink:   row.telegram_link as string | null,
    clickedCount:   row.clicked_count as number,
    convertedFanId: row.converted_fan_id as string | null,
    convertedAt:    row.converted_at as string | null,
    createdAt:      row.created_at   as string,
  };
}
