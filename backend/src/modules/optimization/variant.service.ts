/**
 * Nurture message variants — A/B test different emotional angles per step.
 *
 * Variant selection strategy:
 *   1. Exploration: if any variant has fewer than MIN_SAMPLE sends, pick the least-sent.
 *   2. Exploitation: once all variants have MIN_SAMPLE sends, pick highest conversion rate.
 *
 * This map is additive — sequences not listed here fall back to the base message
 * in nurture.service.ts. The executor checks this map first.
 */
import { supabase } from "../../config/supabase";
import { artistProfile } from "../../config/artist.profile";
import { NurtureVariant, VariantPerformance } from "./optimization.types";

const MIN_SAMPLE = 5;  // minimum sends per variant before exploitation kicks in

const spotify   = artistProfile.musicLinks.spotify   ?? "";
const audiomack = artistProfile.musicLinks.audiomack ?? "";
const streamLine = [
  spotify   && `Spotify: ${spotify}`,
  audiomack && `Audiomack: ${audiomack}`,
].filter(Boolean).join("\n");

// ── Variant definitions per sequence + step ──────────────────────────────────
// Key format: `${sequenceKey}/${stepKey}`

export const STEP_VARIANTS: Record<string, NurtureVariant[]> = {

  "KURIMA/1_welcome": [
    {
      key:   "v0",
      label: "emotional / story-first",
      message:
        `You came in through KURIMA.\n\n` +
        `That's the right door.\n\n` +
        `PRIESST built this EP for everyone who's still in the process — ` +
        `still watering seeds that haven't broken through yet.\n\n` +
        `The EP is ready when you are:\n${streamLine}`,
    },
    {
      key:   "v1",
      label: "direct / community-first",
      message:
        `KURIMA.\n\n` +
        `You know what that word means — you wouldn't have clicked if you didn't.\n\n` +
        `PRIESST made this for builders. The ones still in the field when everyone else went home.\n\n` +
        `Stream it:\n${streamLine}\n\n` +
        `You're in the circle now.`,
    },
  ],

  "KURIMA/2_story": [
    {
      key:   "v0",
      label: "definition / behind-the-music",
      message:
        `KURIMA means "to cultivate" — to tend something even when you can't see it growing.\n\n` +
        `PRIESST wrote this EP during a season where nothing was working on the surface. ` +
        `Every track is a chapter of that season.\n\n` +
        `Which track hit different for you? Reply and let him know.`,
    },
    {
      key:   "v1",
      label: "doubt / inside the grind",
      message:
        `There's a moment in every grind where you question whether it's worth it.\n\n` +
        `PRIESST wrote KURIMA in that exact moment. Not from the other side — from inside it.\n\n` +
        `That's why it sounds the way it does.\n\n` +
        `Which track speaks to where you are right now?`,
    },
  ],

  "11:11/1_welcome": [
    {
      key:   "v0",
      label: "faith / wishful",
      message:
        `11:11.\n\n` +
        `If you came in here, you know what that means.\n\n` +
        `PRIESST made this for the moments you're still believing in something ` +
        `you can't fully see yet. Faith, not religion — trust.\n\n` +
        `Listen here:\n${streamLine}`,
    },
    {
      key:   "v1",
      label: "recognition / resonance",
      message:
        `You catch 11:11 too.\n\n` +
        `PRIESST does. Every time. And every time it's a signal — ` +
        `hold what you're building. It's closer than it looks.\n\n` +
        `He made a whole track for that feeling:\n${streamLine}`,
    },
  ],

  "AKONUCHE/1_welcome": [
    {
      key:   "v0",
      label: "definition / specific",
      message:
        `Akonuche — "what is greater than this?"\n\n` +
        `PRIESST's answer: the people who stayed.\n\n` +
        `This one was written for someone specific. ` +
        `You probably know who yours is too.\n\n` +
        `Listen:\n${streamLine}`,
    },
    {
      key:   "v1",
      label: "direct / gratitude",
      message:
        `PRIESST has one person he wrote Akonuche for.\n\n` +
        `You have one too. The one who showed up when it didn't make sense for them to.\n\n` +
        `Play it for them — or just hold it for yourself:\n${streamLine}`,
    },
  ],

  "FAMILY/1_welcome": [
    {
      key:   "v0",
      label: "loyalty / street",
      message:
        `FAMILY.\n\n` +
        `The ones who stayed when things got heavy.\n\n` +
        `PRIESST knows what that loyalty feels like — and what it costs when it's absent. ` +
        `This track is built on both.\n\n` +
        `${streamLine}`,
    },
    {
      key:   "v1",
      label: "protection / warmth",
      message:
        `Some words mean more than they say.\n\n` +
        `FAMILY is one of them. PRIESST wrote this track because loyalty ` +
        `deserves more than a group chat ping — it deserves a song.\n\n` +
        `${streamLine}`,
    },
  ],
};

// ── Variant selection ─────────────────────────────────────────────────────────

/**
 * Pick a variant for a given sequence + step.
 * Returns the chosen variant, or null if no variants are defined (caller uses base message).
 *
 * sendsPerVariant: pre-fetched counts of how many times each variant has been sent.
 * convRatePerVariant: conversion rate per variant (0-100).
 */
export function selectVariant(
  variantKey:         string,                        // e.g. "KURIMA/1_welcome"
  sendsPerVariant:    Record<string, number>,
  convRatePerVariant: Record<string, number>,
): NurtureVariant | null {
  const variants = STEP_VARIANTS[variantKey];
  if (!variants || variants.length === 0) return null;
  if (variants.length === 1) return variants[0];

  // Exploration: any variant below MIN_SAMPLE → pick least-sent
  const underSampled = variants.filter(v => (sendsPerVariant[v.key] ?? 0) < MIN_SAMPLE);
  if (underSampled.length > 0) {
    underSampled.sort((a, b) => (sendsPerVariant[a.key] ?? 0) - (sendsPerVariant[b.key] ?? 0));
    return underSampled[0];
  }

  // Exploitation: all variants have enough data → pick best conversion rate
  const sorted = [...variants].sort(
    (a, b) => (convRatePerVariant[b.key] ?? 0) - (convRatePerVariant[a.key] ?? 0)
  );
  return sorted[0];
}

// ── Variant performance analytics ────────────────────────────────────────────

export async function getVariantPerformance(): Promise<VariantPerformance[]> {
  if (!supabase) return [];

  // Sends per (sequence_key, step_key, variant_key)
  const { data: logs } = await supabase
    .from("nurture_logs")
    .select("fan_id, sequence_key, step_key, variant_key, status")
    .eq("status", "sent");

  // Conversions per fan (from stream_events) — to attribute back to variants
  const { data: events } = await supabase
    .from("stream_events")
    .select("fan_id, sequence_key");

  const logRows   = logs   ?? [];
  const eventRows = events ?? [];

  // fans who converted, keyed by fan_id
  const convertedFanIds = new Set(eventRows.map(e => e.fan_id).filter(Boolean));

  // Group: variantPath → variantKey → { sends, conversions }
  const stats: Record<string, Record<string, { sends: number; conversions: number }>> = {};

  for (const log of logRows) {
    if (!log.sequence_key || !log.step_key) continue;
    const path    = `${log.sequence_key}/${log.step_key}`;
    const varKey  = log.variant_key ?? "v0";

    if (!stats[path]) stats[path] = {};
    if (!stats[path][varKey]) stats[path][varKey] = { sends: 0, conversions: 0 };

    stats[path][varKey].sends++;
    if (log.fan_id && convertedFanIds.has(log.fan_id)) {
      stats[path][varKey].conversions++;
    }
  }

  // Build output for all defined variant paths
  const result: VariantPerformance[] = [];

  for (const [path, variantMap] of Object.entries(stats)) {
    const [sequenceKey, stepKey] = path.split("/");
    const defined = STEP_VARIANTS[path] ?? [];

    const variants = defined.map(v => {
      const s    = variantMap[v.key] ?? { sends: 0, conversions: 0 };
      const rate = s.sends > 0 ? Math.round((s.conversions / s.sends) * 1000) / 10 : 0;
      return { key: v.key, label: v.label, sends: s.sends, conversions: s.conversions, conversionRate: rate };
    });

    // Also include variants seen in logs but not in definitions
    for (const [vk, s] of Object.entries(variantMap)) {
      if (!variants.find(v => v.key === vk)) {
        const rate = s.sends > 0 ? Math.round((s.conversions / s.sends) * 1000) / 10 : 0;
        variants.push({ key: vk, label: vk, sends: s.sends, conversions: s.conversions, conversionRate: rate });
      }
    }

    const recommended = variants.sort((a, b) => b.conversionRate - a.conversionRate)[0]?.key ?? null;

    result.push({ sequenceKey, stepKey, variants, recommended });
  }

  return result;
}
