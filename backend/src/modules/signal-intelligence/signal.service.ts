import { Signal } from "./signal.types";
import { fetchApifySignals } from "./apify.service";

// ── In-memory cache ───────────────────────────────────────────────────────────
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
let cache: { data: Signal[]; at: number } | null = null;

// ── Mock fallback ─────────────────────────────────────────────────────────────
const mockSignals: Signal[] = [
  {
    id: "mock_001",
    platform: "tiktok",
    keyword: "phonk drift",
    caption: "This phonk beat is taking over every drift edit 🔥",
    engagementScore: 94.2,
    viralityScore: 88.7,
    collectedAt: new Date().toISOString(),
  },
  {
    id: "mock_002",
    platform: "instagram",
    keyword: "afrobeats summer",
    caption: "Afrobeats is the sound of summer 2025 — no debate",
    engagementScore: 87.5,
    viralityScore: 79.3,
    collectedAt: new Date().toISOString(),
  },
  {
    id: "mock_003",
    platform: "youtube",
    keyword: "lofi study hip hop",
    caption: "24/7 lofi beats to study and relax — 2M watching",
    engagementScore: 72.1,
    viralityScore: 65.4,
    collectedAt: new Date().toISOString(),
  },
  {
    id: "mock_004",
    platform: "twitter",
    keyword: "hyperpop revival",
    caption: "Hyperpop is back and nobody is ready for it",
    engagementScore: 81.9,
    viralityScore: 90.2,
    collectedAt: new Date().toISOString(),
  },
];

// ── Public API ────────────────────────────────────────────────────────────────
export async function getRealSignals(): Promise<Signal[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    console.log("[Signals] Serving from cache");
    return cache.data;
  }

  try {
    console.log("[Signals] Fetching from Apify...");
    const signals = await fetchApifySignals();
    cache = { data: signals, at: Date.now() };
    console.log(`[Signals] Got ${signals.length} signals from Apify`);
    return signals;
  } catch (err: any) {
    console.warn("[Signals] Apify unavailable, using mock data:", err.message);
    return mockSignals;
  }
}

// Kept for any internal callers that expect sync mock data
export function getSignals(): Signal[] {
  return mockSignals;
}
