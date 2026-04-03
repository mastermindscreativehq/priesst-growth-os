/**
 * Viral alert detection — two-phase:
 *
 * Phase A (algorithmic): scan recent classified comments against fixed thresholds.
 *   Fast, no API cost, produces "candidates" with raw evidence.
 *
 * Phase B (Claude): if any candidates found, one Haiku call assesses each one:
 *   confidence, narrative headline, description, and recommended action.
 *
 * If no candidates detected, returns immediately with zero alerts.
 */
import Anthropic from "@anthropic-ai/sdk";
import { supabase } from "../../config/supabase";
import { env } from "../../config/env";
import {
  VIRAL_ALERT_SYSTEM_PROMPT,
  VIRAL_ALERT_TOOL,
  AlertType,
} from "./viral-alert.prompt";
import type { ViralAlert, ViralAlertScanResult } from "./comments.types";

const client = new Anthropic({ apiKey: env.anthropicApiKey });

// ── Detection thresholds ──────────────────────────────────────────────────────

const THRESHOLDS = {
  LYRIC_SPIKE:          { minCount: 3, minPct: 0.15 },
  DISCOVERY_WAVE:       { minCount: 3, minPct: 0.20 },
  EMOTIONAL_STORM:      { minCount: 4, minPct: 0.00 },  // absolute only
  TAGGING_SURGE:        { minCount: 3, minPct: 0.10 },
  INFLUENCER_SIGNAL:    { minLikes: 500 },
  CROSS_PLATFORM_BLEED: { minPlatforms: 3 },
  NEGATIVE_SPIKE:       { minCount: 3, minPct: 0.25 },
};

// ── Internal types ────────────────────────────────────────────────────────────

interface AlertCandidate {
  type:     AlertType;
  count:    number;
  evidence: string[];
  rawData:  Record<string, unknown>;
}

interface ClaudeAssessment {
  candidate_index: number;
  confidence:      string;
  headline:        string;
  description:     string;
  recommendation:  string;
}

// ── Fetch window ──────────────────────────────────────────────────────────────

interface WindowRow {
  category:      string;
  sentiment:     string;
  intensity:     string;
  quoted_lyric:  string | null;
  mentioned_song: string | null;
  audience_signal: string | null;
  comments_raw?: {
    platform:      string | null;
    comment_text:  string | null;
    like_count:    number | null;
    scraped_at:    string | null;
  } | null;
}

async function fetchWindow(windowHours: number): Promise<WindowRow[]> {
  if (!supabase) throw new Error("Supabase not configured");

  const since = new Date(Date.now() - windowHours * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from("comments_classified")
    .select(`
      category, sentiment, intensity, quoted_lyric, mentioned_song, audience_signal,
      comments_raw ( platform, comment_text, like_count, scraped_at )
    `)
    .gte("classified_at", since);

  if (error) throw new Error(`Window fetch failed: ${error.message}`);
  return (data ?? []) as unknown as WindowRow[];
}

// ── Phase A: algorithmic detection ───────────────────────────────────────────

function detectCandidates(rows: WindowRow[]): AlertCandidate[] {
  const total     = rows.length;
  const candidates: AlertCandidate[] = [];

  if (total === 0) return candidates;

  // ── LYRIC_SPIKE ────────────────────────────────────────────────────────────
  const lyricRows = rows.filter(r => r.category === "LYRIC_QUOTATION" && r.quoted_lyric);
  const lyricPct  = lyricRows.length / total;
  const tls       = THRESHOLDS.LYRIC_SPIKE;
  if (lyricRows.length >= tls.minCount || lyricPct >= tls.minPct) {
    const lyricCounts: Record<string, number> = {};
    for (const r of lyricRows) {
      if (r.quoted_lyric) lyricCounts[r.quoted_lyric] = (lyricCounts[r.quoted_lyric] ?? 0) + 1;
    }
    const topLyrics = Object.entries(lyricCounts)
      .sort(([, a], [, b]) => b - a).slice(0, 3)
      .map(([lyric, n]) => `"${lyric}" (×${n})`);
    candidates.push({
      type:     "LYRIC_SPIKE",
      count:    lyricRows.length,
      evidence: topLyrics,
      rawData:  { lyricCount: lyricRows.length, totalWindow: total, pct: Math.round(lyricPct * 100) },
    });
  }

  // ── DISCOVERY_WAVE ─────────────────────────────────────────────────────────
  const discRows = rows.filter(r => r.category === "DISCOVERY");
  const discPct  = discRows.length / total;
  const tds      = THRESHOLDS.DISCOVERY_WAVE;
  if (discRows.length >= tds.minCount || discPct >= tds.minPct) {
    const platforms = [...new Set(discRows.map(r => r.comments_raw?.platform).filter(Boolean))];
    candidates.push({
      type:     "DISCOVERY_WAVE",
      count:    discRows.length,
      evidence: platforms.map(p => `${p} (${discRows.filter(r => r.comments_raw?.platform === p).length} new listeners)`),
      rawData:  { discoveryCount: discRows.length, platforms, pct: Math.round(discPct * 100) },
    });
  }

  // ── EMOTIONAL_STORM ────────────────────────────────────────────────────────
  const stormRows = rows.filter(r => r.category === "EMOTIONAL_REACTION" && r.intensity === "high");
  if (stormRows.length >= THRESHOLDS.EMOTIONAL_STORM.minCount) {
    const samples = stormRows.slice(0, 3)
      .map(r => `"${(r.comments_raw?.comment_text ?? "").slice(0, 80)}"`)
      .filter(Boolean);
    candidates.push({
      type:     "EMOTIONAL_STORM",
      count:    stormRows.length,
      evidence: samples,
      rawData:  { highIntensityCount: stormRows.length, totalWindow: total },
    });
  }

  // ── TAGGING_SURGE ──────────────────────────────────────────────────────────
  const tagRows = rows.filter(r => r.category === "SHARE_RECOMMENDATION");
  const tagPct  = tagRows.length / total;
  const tts     = THRESHOLDS.TAGGING_SURGE;
  if (tagRows.length >= tts.minCount || tagPct >= tts.minPct) {
    const samples = tagRows.slice(0, 3)
      .map(r => `"${(r.comments_raw?.comment_text ?? "").slice(0, 80)}"`)
      .filter(Boolean);
    candidates.push({
      type:     "TAGGING_SURGE",
      count:    tagRows.length,
      evidence: samples,
      rawData:  { shareCount: tagRows.length, pct: Math.round(tagPct * 100) },
    });
  }

  // ── INFLUENCER_SIGNAL ──────────────────────────────────────────────────────
  const highEngRows = rows.filter(r => (r.comments_raw?.like_count ?? 0) >= THRESHOLDS.INFLUENCER_SIGNAL.minLikes);
  for (const row of highEngRows) {
    const likes   = row.comments_raw?.like_count ?? 0;
    const text    = row.comments_raw?.comment_text ?? "";
    const platform = row.comments_raw?.platform ?? "unknown";
    candidates.push({
      type:     "INFLUENCER_SIGNAL",
      count:    likes,
      evidence: [`${likes} likes on ${platform}: "${text.slice(0, 100)}"`],
      rawData:  { likes, platform, comment: text.slice(0, 200), category: row.category },
    });
  }

  // ── CROSS_PLATFORM_BLEED ───────────────────────────────────────────────────
  const platMap: Record<string, Set<string>> = {};
  for (const row of rows) {
    const p = row.comments_raw?.platform;
    if (!p) continue;
    if (!platMap[p]) platMap[p] = new Set();
    platMap[p].add(row.category);
  }
  const activePlatforms = Object.keys(platMap);
  if (activePlatforms.length >= THRESHOLDS.CROSS_PLATFORM_BLEED.minPlatforms) {
    // Find categories present on 3+ platforms
    const catByPlat: Record<string, number> = {};
    for (const [, cats] of Object.entries(platMap)) {
      for (const cat of cats) catByPlat[cat] = (catByPlat[cat] ?? 0) + 1;
    }
    const bleedCats = Object.entries(catByPlat)
      .filter(([, n]) => n >= THRESHOLDS.CROSS_PLATFORM_BLEED.minPlatforms)
      .map(([cat]) => cat);
    if (bleedCats.length > 0) {
      candidates.push({
        type:     "CROSS_PLATFORM_BLEED",
        count:    activePlatforms.length,
        evidence: bleedCats.map(cat => `${cat} on ${activePlatforms.join(", ")}`),
        rawData:  { platforms: activePlatforms, bleedCategories: bleedCats },
      });
    }
  }

  // ── NEGATIVE_SPIKE ─────────────────────────────────────────────────────────
  const negRows = rows.filter(r => r.category === "CRITICISM");
  const negPct  = negRows.length / total;
  const tns     = THRESHOLDS.NEGATIVE_SPIKE;
  if (negRows.length >= tns.minCount || negPct >= tns.minPct) {
    const samples = negRows.slice(0, 3)
      .map(r => `"${(r.comments_raw?.comment_text ?? "").slice(0, 80)}"`)
      .filter(Boolean);
    candidates.push({
      type:     "NEGATIVE_SPIKE",
      count:    negRows.length,
      evidence: samples,
      rawData:  { criticismCount: negRows.length, pct: Math.round(negPct * 100), totalWindow: total },
    });
  }

  return candidates;
}

// ── Phase B: Claude assessment ────────────────────────────────────────────────

async function assessWithClaude(candidates: AlertCandidate[]): Promise<ClaudeAssessment[]> {
  const candidateList = candidates
    .map((c, i) => {
      const evidenceLines = c.evidence.map(e => `    - ${e}`).join("\n");
      return `[${i}] TYPE: ${c.type}
  Count: ${c.count}
  Evidence:\n${evidenceLines}
  Raw data: ${JSON.stringify(c.rawData)}`;
    })
    .join("\n\n");

  const response = await client.messages.create({
    model:      "claude-haiku-4-5-20251001",
    max_tokens: 1200,
    system: [
      {
        type:          "text",
        text:          VIRAL_ALERT_SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    tools:       [VIRAL_ALERT_TOOL],
    tool_choice: { type: "tool", name: "assess_viral_alerts" },
    messages: [
      {
        role:    "user",
        content: `Assess these ${candidates.length} viral alert candidate${candidates.length !== 1 ? "s" : ""}:\n\n${candidateList}`,
      },
    ],
  });

  const toolBlock = response.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
  );
  if (!toolBlock) throw new Error("No tool_use block in Claude response");

  const raw = (toolBlock.input as { assessments?: unknown }).assessments;
  if (!Array.isArray(raw)) throw new Error("assessments field is not an array");
  return raw as ClaudeAssessment[];
}

// ── Persist alerts ────────────────────────────────────────────────────────────

async function persistAlerts(
  candidates:   AlertCandidate[],
  assessments:  ClaudeAssessment[],
  windowHours:  number,
): Promise<ViralAlert[]> {
  if (!supabase || candidates.length === 0) return [];

  const byIndex = new Map<number, ClaudeAssessment>();
  for (const a of assessments) byIndex.set(a.candidate_index, a);

  const rows = candidates.map((c, i) => {
    const assessment = byIndex.get(i);
    return {
      alert_type:  c.type,
      confidence:  assessment?.confidence  ?? "low",
      alert_json:  {
        headline:       assessment?.headline       ?? c.type,
        description:    assessment?.description    ?? "",
        recommendation: assessment?.recommendation ?? "",
        evidence:       c.evidence,
        windowHours,
        count:          c.count,
        rawData:        c.rawData,
      },
    };
  });

  const { data, error } = await supabase
    .from("viral_alerts")
    .insert(rows)
    .select();

  if (error) throw new Error(`Failed to persist alerts: ${error.message}`);
  return (data ?? []) as ViralAlert[];
}

// ── Public: scan for alerts ───────────────────────────────────────────────────

export async function scanForAlerts(windowHours = 24): Promise<ViralAlertScanResult> {
  if (!supabase) throw new Error("Supabase not configured");

  console.log(`[Alerts] Scanning last ${windowHours}h...`);

  const rows       = await fetchWindow(windowHours);
  const candidates = detectCandidates(rows);

  console.log(`[Alerts] ${rows.length} comments in window — ${candidates.length} candidate(s) detected`);

  if (candidates.length === 0) {
    return { windowHours, totalComments: rows.length, alertsDetected: 0, alerts: [] };
  }

  let assessments: ClaudeAssessment[] = [];
  try {
    assessments = await assessWithClaude(candidates);
  } catch (err) {
    console.error("[Alerts] Claude assessment failed — storing with low confidence:", (err as Error).message);
    assessments = candidates.map((_, i) => ({
      candidate_index: i,
      confidence:      "low",
      headline:        candidates[i]?.type ?? "Unknown alert",
      description:     "Assessment unavailable — manual review required.",
      recommendation:  "Review the alert data manually.",
    }));
  }

  const alerts = await persistAlerts(candidates, assessments, windowHours);

  console.log(`[Alerts] ${alerts.length} alert(s) stored`);
  return { windowHours, totalComments: rows.length, alertsDetected: alerts.length, alerts };
}

// ── Public: list alerts ───────────────────────────────────────────────────────

export async function getAlerts(limit = 20): Promise<ViralAlert[]> {
  if (!supabase) throw new Error("Supabase not configured");

  const { data, error } = await supabase
    .from("viral_alerts")
    .select("*")
    .order("detected_at", { ascending: false })
    .limit(Math.min(limit, 100));

  if (error) throw new Error(`Failed to fetch alerts: ${error.message}`);
  return (data ?? []) as ViralAlert[];
}
