/**
 * Operator alert system.
 *
 * Sends Telegram messages to PRIESST (the operator) when:
 *  - a new best keyword overtakes the previous one
 *  - a high-intent fan is detected
 *
 * State is in-memory — alerts reset on server restart (intentional for MVP).
 * Set TELEGRAM_ALERT_CHAT_ID in .env to PRIESST's personal Telegram user ID.
 */
import { env } from "../../config/env";
import { sendBotMessage } from "../fan-capture/telegram.service";
import { IntelligenceInsights } from "../intelligence/intelligence.types";
import { FanScore } from "../intelligence/intelligence.types";

// ── Session state ─────────────────────────────────────────────────────────────
let lastBestKeyword: string | null     = null;
const alertedHighIntentFanIds          = new Set<string>();

// ── Core send ─────────────────────────────────────────────────────────────────

export async function sendOperatorAlert(message: string): Promise<void> {
  if (!env.telegramAlertChatId) {
    console.log("[Alert] TELEGRAM_ALERT_CHAT_ID not set — alert would have sent:", message.slice(0, 80));
    return;
  }
  try {
    await sendBotMessage(env.telegramAlertChatId, message);
    console.log("[Alert] ✅ Operator alert sent:", message.slice(0, 60));
  } catch (err) {
    console.error("[Alert] ❌ Failed to send operator alert:", (err as Error).message);
  }
}

// ── Keyword change detection ──────────────────────────────────────────────────

export async function checkNewBestKeyword(insights: IntelligenceInsights): Promise<string | null> {
  const current = insights.bestKeyword?.keyword ?? null;
  if (!current) return null;

  if (lastBestKeyword !== null && lastBestKeyword !== current) {
    const prev = lastBestKeyword;
    lastBestKeyword = current;

    const rate = insights.bestKeyword?.conversionRate ?? 0;
    const conv = insights.bestKeyword?.conversions    ?? 0;

    const msg =
      `Traffic shift detected.\n\n` +
      `New top keyword: ${current}\n` +
      `Previous: ${prev}\n\n` +
      `${current} → ${rate}% conversion rate | ${conv} tracked clicks\n\n` +
      `Push more traffic to: https://t.me/${env.telegramBotUsername}?start=${current.toLowerCase()}`;

    await sendOperatorAlert(msg);
    console.log(`[Alert] New best keyword: ${current} (was ${prev})`);
    return `New best keyword: ${current}`;
  }

  // First run — set baseline silently
  if (lastBestKeyword === null) {
    lastBestKeyword = current;
  }

  return null;
}

// ── High-intent fan detection ─────────────────────────────────────────────────

const HIGH_INTENT_THRESHOLD = 50;

export async function checkHighIntentFans(
  fanScores: FanScore[],
  getFanTelegramId: (fanId: string) => Promise<string | null>,
): Promise<Array<{ fanId: string; name: string; score: number; telegramId: string | null }>> {
  const triggered: Array<{ fanId: string; name: string; score: number; telegramId: string | null }> = [];

  for (const fan of fanScores) {
    if (fan.score < HIGH_INTENT_THRESHOLD) continue;
    if (alertedHighIntentFanIds.has(fan.fanId)) continue;

    alertedHighIntentFanIds.add(fan.fanId);

    const telegramId = await getFanTelegramId(fan.fanId);

    // Message to the fan (VIP acknowledgement)
    if (telegramId) {
      try {
        await sendBotMessage(telegramId,
          `You're one of the first.\n\n` +
          `PRIESST sees the real ones. The people who actually listen, not just stream.\n\n` +
          `You're in the inner circle now. Stay close — something's coming before anyone else hears it.`
        );
        console.log(`[Alert] ✅ High-intent message sent to fan ${fan.fanId} (${fan.name}, score ${fan.score})`);
      } catch (err) {
        console.error(`[Alert] ❌ Failed to send high-intent message to ${fan.fanId}:`, (err as Error).message);
      }
    }

    // Operator alert
    await sendOperatorAlert(
      `High-intent fan detected.\n\n` +
      `${fan.name} — score: ${fan.score}pts\n` +
      `Entry: ${fan.entryKeyword ?? "—"} | Platform: ${fan.platform ?? "—"}\n` +
      `Clicks: ${fan.clicks} | Nurture steps received: ${fan.stepsReceived}\n\n` +
      `${telegramId ? "VIP message sent automatically." : "No Telegram ID — manual follow-up needed."}`
    );

    triggered.push({ fanId: fan.fanId, name: fan.name, score: fan.score, telegramId });
  }

  return triggered;
}

export { HIGH_INTENT_THRESHOLD };
