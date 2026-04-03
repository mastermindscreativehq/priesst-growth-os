import TelegramBot from "node-telegram-bot-api";
import { env } from "../../config/env";
import { artistProfile } from "../../config/artist.profile";
import { captureFan } from "./fan.service";
import { triggerNurtureStep } from "./nurture-executor.service";
import { resolveCapturePayload, markLinkConverted } from "../outreach/lead-capture-links.service";
import { recordReply } from "../outreach/outreach.service";

let bot: TelegramBot | null = null;
let botActive = false;

// ── Payload normalization (matches link generation in content engine) ──────────
export function normalizePayload(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

// ── Deep link builder ──────────────────────────────────────────────────────────
export function generateTelegramLink(
  payload: string
): { link: string | null; payload: string; warning?: string } {
  const normalized = normalizePayload(payload);
  if (env.telegramBotUsername) {
    return { link: `https://t.me/${env.telegramBotUsername}?start=${normalized}`, payload: normalized };
  }
  return {
    link:    null,
    payload: normalized,
    warning: "TELEGRAM_BOT_USERNAME not set — set it in .env to generate full deep links",
  };
}

export function isBotActive(): boolean {
  return botActive;
}

// ── Exported send function (used by nurture-executor to avoid circular deps) ──
export async function sendBotMessage(chatId: string | number, text: string): Promise<void> {
  if (!bot) throw new Error("Telegram bot is not initialized");
  await bot.sendMessage(chatId, text);
}

// ── Welcome message templates (PRIESST-specific, warm) ───────────────────────

const spotify    = artistProfile.musicLinks.spotify    ?? "";
const audiomack  = artistProfile.musicLinks.audiomack  ?? "";
const appleMusic = artistProfile.musicLinks.appleMusic ?? "";

const STREAM_LINKS =
  (spotify    ? `Spotify → ${spotify}\n`    : "") +
  (audiomack  ? `Audiomack → ${audiomack}\n` : "") +
  (appleMusic ? `Apple Music → ${appleMusic}` : "");

const BASE_WELCOME = `Welcome to PRIESST Circle.

Real stories. Real music. No noise.

You're inside now.

${STREAM_LINKS}`.trim();

const KEYWORD_MESSAGES: Record<string, string> = {
  kurima: `You came in through KURIMA.

That's the come-up. The grind. The survival.

PRIESST wrote KURIMA for everyone building something from nothing — when the ground is dry and you still have to water your own roots.

The EP is out. Start here:
${STREAM_LINKS}

Stay close. More real ones incoming.`,

  "1111": `11:11.

If you sent this, you already know what it means.

This is for the moments you're talking to something bigger than yourself. PRIESST wrote 11:11 from that exact place.

Listen:
${STREAM_LINKS}

This is just the beginning.`,

  akonuche: `Akonuche.

It means "what is greater than this?" — PRIESST's answer is family.

He wrote this for someone specific. You probably know who yours is too.

Listen:
${STREAM_LINKS}

You're in the right place.`,

  family: `FAMILY.

The ones who stayed when things got heavy.

PRIESST grew up knowing loyalty is rare. This track is a document of that.

${STREAM_LINKS}

More coming. Stay.`,
};

function buildWelcome(payload?: string): string {
  if (!payload) return BASE_WELCOME;
  const key = normalizePayload(payload);
  return KEYWORD_MESSAGES[key] ?? `${BASE_WELCOME}\n\nYou joined through: ${payload}`;
}

// ── Parse payload → source metadata ──────────────────────────────────────────

interface ParsedPayload {
  entryKeyword:    string;
  sourceSignalId?: string;
  sourceContentId?: string;
}

function parsePayload(raw: string): ParsedPayload {
  const trimmed = raw.trim();
  if (trimmed.startsWith("signal_"))  return { entryKeyword: trimmed, sourceSignalId:  trimmed.slice(7) };
  if (trimmed.startsWith("content_")) return { entryKeyword: trimmed, sourceContentId: trimmed.slice(8) };
  return { entryKeyword: trimmed.toUpperCase() };
}

// ── Bot initialization ────────────────────────────────────────────────────────

export function initTelegramBot(): void {
  if (!env.telegramPollingEnabled || !env.telegramBotToken) {
    console.log("[Telegram] Polling disabled in this environment");
    return;
  }

  try {
    bot = new TelegramBot(env.telegramBotToken, { polling: true });
    botActive = true;
    console.log("[Telegram] Bot started (polling mode)");
    if (env.telegramBotUsername) {
      console.log(`[Telegram] Deep links: https://t.me/${env.telegramBotUsername}?start=<keyword>`);
    }

    // Handle /start and /start <payload>
    bot.onText(/\/start(.*)/, async (msg, match) => {
      const chatId     = msg.chat.id;
      const rawPayload = (match?.[1] ?? "").trim();
      const tgUser     = msg.from;

      // ── Diagnostic: dump everything received ──────────────────────────────
      console.log("[Telegram] /start triggered. msg.from:", JSON.stringify(tgUser));
      console.log("[Telegram] raw payload from match[1]:", JSON.stringify(rawPayload));

      // 1. Send welcome message first so it's never blocked by DB errors
      const welcome = buildWelcome(rawPayload || undefined);
      bot!.sendMessage(chatId, welcome).catch((e: Error) => {
        console.error("[Telegram] sendMessage failed:", e.message);
      });

      // 2. Capture fan in Supabase
      try {
        // Check if this is a lead capture payload (e.g. "lead_ld_a3f9x2")
        const captureResolution = rawPayload
          ? await resolveCapturePayload(rawPayload).catch(() => null)
          : null;

        const parsed = rawPayload ? parsePayload(rawPayload) : { entryKeyword: "ORGANIC" };
        console.log("[Telegram] parsed payload:", JSON.stringify(parsed));

        const fanInput = {
          telegramUserId:  tgUser?.id != null ? String(tgUser.id) : undefined,
          username:        tgUser?.username    || undefined,
          firstName:       tgUser?.first_name  || undefined,
          lastName:        tgUser?.last_name   || undefined,
          sourcePlatform:  "telegram" as const,
          entryKeyword:    parsed.entryKeyword,
          sourceSignalId:  parsed.sourceSignalId,
          sourceContentId: parsed.sourceContentId,
        };

        console.log("[Telegram] Calling captureFan from Telegram. Input:", JSON.stringify(fanInput));
        const saved = await captureFan(fanInput);
        console.log("[Telegram] Telegram fan saved successfully:", JSON.stringify(saved));

        // 3a. If this was a lead capture link — link the fan back to the lead
        if (captureResolution && saved.id) {
          markLinkConverted(captureResolution.linkCode, saved.id).catch(() => {});
          console.log(`[Telegram] Lead capture link converted: leadId=${captureResolution.leadId} fanId=${saved.id}`);
        }

        // 3b. Fire nurture step 1 (story follow-up) — fire-and-forget, never blocks capture
        const sendFn = (id: string | number, text: string) =>
          bot!.sendMessage(id, text).then(() => undefined);
        triggerNurtureStep(saved, 1, sendFn).catch((err) =>
          console.error("[Telegram] Nurture step 1 error:", err)
        );
      } catch (err) {
        console.error("[Telegram] Fan capture error (full):", err);
      }
    });

    // Track replies from leads who received outreach messages
    bot.on("message", async (msg) => {
      if (!msg.text || msg.text.startsWith("/")) return;  // skip commands
      const chatId = String(msg.chat.id);
      recordReply(chatId, msg.text).catch(() => {});
    });

    bot.on("polling_error", (err: Error) => {
      // 409 = another instance already polling — common in dev hot-reloads
      if (err.message.includes("409")) {
        console.warn("[Telegram] Polling conflict (409) — another instance running. Stopping this one.");
        bot?.stopPolling();
        botActive = false;
      } else {
        console.error("[Telegram] Polling error:", err.message);
      }
    });

    // Graceful shutdown
    process.once("SIGINT",  () => bot?.stopPolling());
    process.once("SIGTERM", () => bot?.stopPolling());

  } catch (err) {
    console.error("[Telegram] Failed to start:", (err as Error).message);
    // App keeps running — Telegram is optional
  }
}
