/**
 * Nurture executor — sends one nurture step to a fan and logs the result.
 *
 * Accepts a `sendMessage` function rather than importing telegram.service
 * directly, which prevents a circular dependency:
 *   telegram.service → nurture-executor → telegram.service
 *
 * Variant selection: checks STEP_VARIANTS for A/B options. If variants exist,
 * picks the least-sent (exploration) or best-converting (exploitation).
 * Falls back to the base message in nurture.service.ts if no variants defined.
 */
import { supabase } from "../../config/supabase";
import { Fan } from "./fan.types";
import { getSequenceByKeyword } from "./nurture.service";
import { logNurtureStep } from "./nurture-log.service";
import { injectTrackableLinks } from "../conversion/tracking-links";
import { normalizeSongKey } from "../conversion/song.map";
import { STEP_VARIANTS, selectVariant } from "../optimization/variant.service";
import { getCachedVariantKey, isCacheStale, invalidateVariantCache } from "../optimization/variant-cache.service";

export type MessageSender = (chatId: string | number, text: string) => Promise<void>;

// ── Pre-fetch variant stats for selection ─────────────────────────────────────

async function getVariantStats(variantPath: string): Promise<{
  sendsPerVariant:    Record<string, number>;
  convRatePerVariant: Record<string, number>;
}> {
  const sendsPerVariant:    Record<string, number> = {};
  const convRatePerVariant: Record<string, number> = {};

  if (!supabase) return { sendsPerVariant, convRatePerVariant };

  const [logsRes, eventsRes] = await Promise.all([
    supabase
      .from("nurture_logs")
      .select("fan_id, variant_key")
      .eq("status", "sent")
      .filter("step_key", "eq", variantPath.split("/")[1])
      .filter("sequence_key", "eq", variantPath.split("/")[0]),
    supabase
      .from("stream_events")
      .select("fan_id"),
  ]);

  const logs          = logsRes.data   ?? [];
  const convertedIds  = new Set((eventsRes.data ?? []).map(e => e.fan_id).filter(Boolean));

  const conversionsByVariant: Record<string, number> = {};

  for (const log of logs) {
    const vk = log.variant_key ?? "v0";
    sendsPerVariant[vk] = (sendsPerVariant[vk] ?? 0) + 1;
    if (log.fan_id && convertedIds.has(log.fan_id)) {
      conversionsByVariant[vk] = (conversionsByVariant[vk] ?? 0) + 1;
    }
  }

  for (const [vk, sends] of Object.entries(sendsPerVariant)) {
    const convs = conversionsByVariant[vk] ?? 0;
    convRatePerVariant[vk] = sends > 0 ? convs / sends : 0;
  }

  return { sendsPerVariant, convRatePerVariant };
}

// ── Main trigger function ─────────────────────────────────────────────────────

/**
 * @param fan         Full fan row from Supabase
 * @param stepNumber  1-indexed (1=welcome, 2=story, 3=cta)
 * @param sendMessage Delivery function — null means no channel available yet
 */
export async function triggerNurtureStep(
  fan: Fan,
  stepNumber: number = 1,
  sendMessage: MessageSender | null = null,
): Promise<void> {
  if (!fan.entry_keyword) {
    console.log(`[Nurture] Fan ${fan.id} has no entry_keyword — skipping`);
    return;
  }

  const sequence = getSequenceByKeyword(fan.entry_keyword);
  if (!sequence) {
    console.log(`[Nurture] No sequence for keyword "${fan.entry_keyword}" — skipping`);
    return;
  }

  const step = sequence.steps[stepNumber - 1];
  if (!step) {
    console.log(`[Nurture] Step ${stepNumber} not found in sequence "${sequence.keyword}"`);
    return;
  }

  const stepKey     = `${step.step}_${step.type}`;
  const variantPath = `${sequence.keyword}/${stepKey}`;

  console.log(`[Nurture] Triggering "${sequence.keyword}" step "${stepKey}" for fan ${fan.id}`);

  // ── Select variant (or fall back to base message) ──────────────────────────
  const hasVariants = (STEP_VARIANTS[variantPath]?.length ?? 0) > 0;
  let selectedVariantKey: string | undefined;
  let baseMessage = step.message;

  if (hasVariants) {
    // ── Fast path: use cached winner (set by autonomous scheduler) ──────────
    const cachedKey = getCachedVariantKey(variantPath);
    const variantDefs = STEP_VARIANTS[variantPath] ?? [];
    let variant = cachedKey && !isCacheStale()
      ? (variantDefs.find(v => v.key === cachedKey) ?? null)
      : null;

    if (variant) {
      console.log(`[Nurture] Variant from cache: ${variantPath} → ${variant.key} (${variant.label})`);
    } else {
      // ── Slow path: live Supabase query (cache miss or stale) ─────────────
      const stats = await getVariantStats(variantPath);
      variant = selectVariant(variantPath, stats.sendsPerVariant, stats.convRatePerVariant);
      if (variant) {
        console.log(`[Nurture] Variant from live query: ${variantPath} → ${variant.key} (${variant.label})`);
      }
    }

    if (variant) {
      selectedVariantKey = variant.key;
      baseMessage        = variant.message;
    }
  }

  let status: "sent" | "failed" | "skipped" = "skipped";

  if (!fan.telegram_user_id) {
    console.log(`[Nurture] Fan ${fan.id} has no telegram_user_id — logging as skipped`);
  } else if (!sendMessage) {
    console.log(`[Nurture] No delivery channel for fan ${fan.id} — logging as skipped`);
  } else {
    try {
      const songKey = normalizeSongKey(sequence.song);
      const message = injectTrackableLinks(baseMessage, fan.id, songKey, sequence.keyword, stepKey);

      await sendMessage(fan.telegram_user_id, message);
      status = "sent";
      console.log(`[Nurture] ✅ "${stepKey}"${selectedVariantKey ? ` [${selectedVariantKey}]` : ""} delivered to ${fan.telegram_user_id}`);
    } catch (err) {
      status = "failed";
      console.error(`[Nurture] ❌ Failed to deliver "${stepKey}" to ${fan.telegram_user_id}:`, err);
    }
  }

  try {
    await logNurtureStep({
      fan_id:       fan.id,
      sequence_key: sequence.keyword,
      step_key:     stepKey,
      variant_key:  selectedVariantKey,
      message:      baseMessage,
      status,
    });
  } catch (logErr) {
    console.error("[Nurture] Log write failed:", logErr);
  }
}
