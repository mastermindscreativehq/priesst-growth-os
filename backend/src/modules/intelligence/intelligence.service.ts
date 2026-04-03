import { supabase } from "../../config/supabase";
import {
  IntelligenceInsights,
  KeywordInsight,
  SequenceInsight,
  FanScore,
  StepPerformance,
} from "./intelligence.types";

function emptyInsights(): IntelligenceInsights {
  return {
    bestKeyword:      null,
    bestSequence:     null,
    topPlatform:      null,
    keywordInsights:  [],
    sequenceInsights: [],
    stepPerformance:  [],
    fanScores:        [],
    totalFans:        0,
    totalConversions: 0,
    generatedAt:      new Date().toISOString(),
  };
}

function fanDisplayName(
  f: { first_name?: string | null; last_name?: string | null; username?: string | null } | null,
  id: string
): string {
  if (!f) return `fan_${id.slice(0, 6)}`;
  if (f.first_name) return `${f.first_name}${f.last_name ? " " + f.last_name : ""}`;
  if (f.username)   return `@${f.username}`;
  return `fan_${id.slice(0, 6)}`;
}

export async function getIntelligenceInsights(): Promise<IntelligenceInsights> {
  if (!supabase) return emptyInsights();

  // ── Parallel fetch from all three tables ────────────────────────────────────
  const [eventsRes, fansRes, logsRes] = await Promise.all([
    supabase
      .from("stream_events")
      .select("fan_id, destination, sequence_key, step_key, entry_keyword, song_key")
      .limit(5000),
    supabase
      .from("fans")
      .select("id, first_name, last_name, username, entry_keyword, source_platform")
      .limit(2000),
    supabase
      .from("nurture_logs")
      .select("fan_id, sequence_key, step_key, status")
      .eq("status", "sent")
      .limit(5000),
  ]);

  if (eventsRes.error) console.error("[Intelligence] stream_events fetch error:", eventsRes.error.message);
  if (fansRes.error)   console.error("[Intelligence] fans fetch error:",          fansRes.error.message);
  if (logsRes.error)   console.error("[Intelligence] nurture_logs fetch error:",  logsRes.error.message);

  const events = eventsRes.data ?? [];
  const fans   = fansRes.data   ?? [];
  const logs   = logsRes.data   ?? [];

  // ── Fans per entry_keyword ─────────────────────────────────────────────────
  const fansPerKeyword: Record<string, number> = {};
  const fanMap: Record<string, typeof fans[0]> = {};

  for (const fan of fans) {
    fanMap[fan.id] = fan;
    const kw = (fan.entry_keyword ?? "").toUpperCase();
    if (kw) fansPerKeyword[kw] = (fansPerKeyword[kw] ?? 0) + 1;
  }

  // ── Conversions per destination ────────────────────────────────────────────
  const byDestination: Record<string, number> = {};

  // ── Conversions per sequence_key (keyword proxy) + step breakdown ──────────
  const convBySequence: Record<string, number> = {};
  const stepBreakdown:  Record<string, Record<string, number>> = {};  // seqKey → stepKey → count

  // ── Conversions per fan ────────────────────────────────────────────────────
  const clicksPerFan: Record<string, number> = {};

  for (const ev of events) {
    if (ev.destination) byDestination[ev.destination] = (byDestination[ev.destination] ?? 0) + 1;

    const seq = ev.sequence_key?.toUpperCase() ?? null;
    if (seq) {
      convBySequence[seq] = (convBySequence[seq] ?? 0) + 1;

      const step = ev.step_key ?? "unknown";
      if (!stepBreakdown[seq]) stepBreakdown[seq] = {};
      stepBreakdown[seq][step] = (stepBreakdown[seq][step] ?? 0) + 1;
    }

    const fid = ev.fan_id;
    if (fid) clicksPerFan[fid] = (clicksPerFan[fid] ?? 0) + 1;
  }

  // ── Nurture steps received per fan ────────────────────────────────────────
  const stepsPerFan:           Record<string, number> = {};
  const uniqueSeqsPerFan:      Record<string, Set<string>> = {};

  for (const log of logs) {
    const fid = log.fan_id;
    if (!fid) continue;
    stepsPerFan[fid] = (stepsPerFan[fid] ?? 0) + 1;
    if (!uniqueSeqsPerFan[fid]) uniqueSeqsPerFan[fid] = new Set();
    if (log.sequence_key) uniqueSeqsPerFan[fid].add(log.sequence_key);
  }

  // ── Fan scores: clicks×10 + steps×5 + uniqueSequences×20 ─────────────────
  const allFanIds = new Set([
    ...Object.keys(clicksPerFan),
    ...Object.keys(stepsPerFan),
  ]);

  const fanScores: FanScore[] = [];
  for (const fid of allFanIds) {
    const clicks         = clicksPerFan[fid]  ?? 0;
    const stepsReceived  = stepsPerFan[fid]   ?? 0;
    const uniqueSeqs     = uniqueSeqsPerFan[fid]?.size ?? 0;
    const score          = (clicks * 10) + (stepsReceived * 5) + (uniqueSeqs * 20);
    const fan            = fanMap[fid] ?? null;

    fanScores.push({
      fanId:         fid,
      name:          fanDisplayName(fan, fid),
      score,
      clicks,
      stepsReceived,
      entryKeyword:  fan?.entry_keyword ?? null,
      platform:      fan?.source_platform ?? null,
    });
  }
  fanScores.sort((a, b) => b.score - a.score);

  // ── Keyword insights (conversion rate) ────────────────────────────────────
  const allKeywords = new Set([
    ...Object.keys(fansPerKeyword),
    ...Object.keys(convBySequence),
  ]);

  const keywordInsights: KeywordInsight[] = [];
  for (const kw of allKeywords) {
    const fansCount   = fansPerKeyword[kw] ?? 0;
    const conversions = convBySequence[kw]  ?? 0;
    const rate        = fansCount > 0 ? Math.round((conversions / fansCount) * 1000) / 10 : 0;
    keywordInsights.push({ keyword: kw, fansCaptures: fansCount, conversions, conversionRate: rate });
  }
  keywordInsights.sort((a, b) => b.conversions - a.conversions);

  // ── Sequence insights ─────────────────────────────────────────────────────
  const sequenceInsights: SequenceInsight[] = Object.entries(convBySequence).map(([seqKey, conversions]) => {
    const steps = stepBreakdown[seqKey] ?? {};
    const bestStep = Object.entries(steps).sort(([, a], [, b]) => b - a)[0]?.[0] ?? null;
    return { sequenceKey: seqKey, conversions, stepBreakdown: steps, bestStep };
  }).sort((a, b) => b.conversions - a.conversions);

  // ── Step performance (flat list for display) ──────────────────────────────
  const stepPerformance: StepPerformance[] = [];
  for (const [seqKey, steps] of Object.entries(stepBreakdown)) {
    for (const [stepKey, clicks] of Object.entries(steps)) {
      stepPerformance.push({ sequenceKey: seqKey, stepKey, clicks });
    }
  }
  stepPerformance.sort((a, b) => b.clicks - a.clicks);

  // ── Top platform ──────────────────────────────────────────────────────────
  const topPlatform = Object.entries(byDestination).sort(([, a], [, b]) => b - a)[0]?.[0] ?? null;

  // ── Best keyword / best sequence ──────────────────────────────────────────
  const bestKeyword  = keywordInsights[0]  ?? null;
  const bestSequence = sequenceInsights[0] ?? null;

  console.log(`[Intelligence] Insights computed: ${fans.length} fans | ${events.length} events | ${logs.length} nurture logs`);

  return {
    bestKeyword,
    bestSequence,
    topPlatform,
    keywordInsights,
    sequenceInsights,
    stepPerformance,
    fanScores:        fanScores.slice(0, 20),
    totalFans:        fans.length,
    totalConversions: events.length,
    generatedAt:      new Date().toISOString(),
  };
}
